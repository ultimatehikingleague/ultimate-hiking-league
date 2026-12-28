// Run with go run scripts/check-auth-mail.go <local export directory>.
package main

import (
	"bytes"
	"fmt"
	"html/template"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

func check(ok bool, detail string) {
	if !ok {
		panic(detail)
	}
}
func main() {
	dir := os.Args[1]
	codes := strings.Fields("de en fr nl it es pl cs da nb hu sv is pt el fi sl sk et lt lv sr ro bg hr ca lb ga mt tr rm cnr nn uk ru")
	n := 0
	for _, kind := range strings.Fields("confirmation invite magic_link email_change recovery reauthentication") {
		parse := func(s string) *template.Template {
			return template.Must(template.ParseFiles(filepath.Join(dir, kind+s)))
		}
		subject, body := parse(".subject.txt"), parse(".html")
		type meta = map[string]any
		render := func(data meta) [2]string {
			var result [2]string
			for i, t := range []*template.Template{subject, body} {
				var b bytes.Buffer
				err := t.Execute(&b, meta{"Data": data, "ConfirmationURL": "https://example.org/confirm?a=1&b=2", "Token": "130072", "SiteURL": "https://example.org", "Email": "old@example.org", "NewEmail": "new@example.org"})
				if err != nil {
					panic(err)
				}
				result[i] = b.String()
				check(!strings.Contains(result[i], "ZgotmplZ") && !strings.Contains(result[i], "<no value>"), kind)
			}
			check(strings.HasPrefix(result[0], "Ultimate Hiking League – ") && !strings.ContainsAny(result[0], "\r\n<>&") && len(result[0]) < 200, kind)
			if kind == "reauthentication" {
				check(strings.Contains(result[1], "130072"), kind)
			} else {
				check(strings.Contains(result[1], "https://example.org/confirm?a=1&amp;b=2"), kind)
			}
			if kind == "email_change" {
				check(strings.Contains(result[1], "old@example.org → new@example.org"), kind)
			}
			if kind == "invite" {
				check(strings.Contains(result[1], "https://example.org"), kind)
			}
			n++
			return result
		}
		ref := map[string][2]string{}
		for _, code := range codes {
			pair := render(meta{"uhl_language": code})
			ref[code] = pair
			tag := code
			switch code {
			case "pt":
				tag = "pt-PT"
			case "rm":
				tag = "rm-CH"
			case "en":
				tag = "en-GB"
			case "sr":
				tag = "sr-Cyrl"
			case "cnr":
				tag = "sr-Latn-ME"
			}
			check(strings.Contains(pair[1], "lang=\""+tag+"\""), kind+code)
			raw, err := os.ReadFile(filepath.Join(dir, kind+".subject.txt"))
			if err != nil {
				panic(err)
			}
			start := "{{ else }}"
			if code != "en" {
				start = "eq $code \"" + code + "\" }}"
			}
			_, tail, found := strings.Cut(string(raw), start)
			check(found && pair[0] == "Ultimate Hiking League – "+strings.Split(tail, "{{")[0], kind+code)
			if kind == "confirmation" || kind == "recovery" || kind == "reauthentication" {
				check(strings.Contains(pair[1], strings.TrimPrefix(pair[0], "Ultimate Hiking League – ")), kind+code)
			}
		}
		for _, code := range codes {
			for _, field := range []string{"language", "preferred_language", "locale"} {
				check(render(meta{field: code}) == ref[code], field+code)
			}
		}
		for raw, expected := range map[string]string{"": "en", "zz": "en", "de_AT": "de", "fr-FR": "fr", "sr-ME": "cnr", "sr-Latn-ME": "cnr", "no-NO": "nb", "sr-Cyrl": "sr", "de\r\nBcc: other": "en"} {
			check(render(meta{"locale": raw}) == ref[expected], raw)
		}
		check(render(nil) == ref["en"], kind)
		check(render(meta{"uhl_language": "uk", "locale": "de"}) == ref["uk"], kind)
		check(regexp.MustCompile(" – [^ ]").MatchString(ref["en"][0]), kind)
		fmt.Println(kind, ref["de"][0], ref["en"][0])
	}
	fmt.Println(n, "subject/body pairs OK")
}
