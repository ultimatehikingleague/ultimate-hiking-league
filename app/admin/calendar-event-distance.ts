import { fallbackLocale, isLocale, type Locale } from '../../i18n/locales'

export const calendarMinimumDistanceError = 'uhl_calendar_minimum_distance'

export function meetsCalendarMinimumDistance(distances: readonly number[]) {
  return distances.some(distance => Number.isFinite(distance) && distance >= 4)
}

const minimumDistanceMessages: Record<Locale, string> = {
  de: 'Mindestens eine offiziell angebotene Wanderdistanz muss 4 km oder länger sein.',
  en: 'At least one officially offered walking distance must be 4 km or longer.',
  fr: 'Au moins un parcours de marche officiellement proposé doit faire 4 km ou plus.',
  nl: 'Minstens één officieel aangeboden wandelafstand moet 4 km of langer zijn.',
  pl: 'Co najmniej jeden oficjalnie oferowany dystans marszu musi wynosić 4 km lub więcej.',
  it: 'Almeno una delle distanze di camminata ufficialmente proposte deve essere di 4 km o più.',
  es: 'Al menos una de las distancias de marcha ofrecidas oficialmente debe ser de 4 km o más.',
  cs: 'Alespoň jedna oficiálně nabízená pěší trasa musí měřit 4 km nebo více.',
  da: 'Mindst én officiel vandrerute skal være på 4 km eller mere.',
  nb: 'Minst én offisiell turrute må være 4 km eller lengre.',
  hu: 'Legalább egy hivatalosan meghirdetett túratávnak el kell érnie a 4 km-t.',
  sv: 'Minst en officiell vandringssträcka måste vara 4 km eller längre.',
  is: 'Að minnsta kosti ein opinber gönguleið verður að vera 4 km eða lengri.',
  pt: 'Pelo menos um dos percursos pedestres oficiais deve ter 4 km ou mais.',
  el: 'Τουλάχιστον μία επίσημη πεζοπορική διαδρομή πρέπει να έχει μήκος 4 km ή περισσότερο.',
  fi: 'Vähintään yhden virallisen vaellusreitin on oltava vähintään 4 km pitkä.',
  sl: 'Vsaj ena uradna pohodniška trasa mora biti dolga najmanj 4 km.',
  sk: 'Aspoň jedna oficiálna pešia trasa musí merať najmenej 4 km.',
  et: 'Vähemalt üks ametlik matkarada peab olema 4 km pikk või pikem.',
  lt: 'Bent viena oficiali žygio trasa turi būti 4 km arba ilgesnė.',
  lv: 'Vismaz vienam oficiālajam pārgājiena maršrutam jābūt vismaz 4 km garam.',
  sr: 'Најмање једна званична пешачка стаза мора бити дуга бар 4 km.',
  ro: 'Cel puțin unul dintre traseele oficiale de drumeție trebuie să aibă minimum 4 km.',
  bg: 'Поне един официален пешеходен маршрут трябва да е с дължина най-малко 4 km.',
  hr: 'Barem jedna službena pješačka ruta mora biti duga najmanje 4 km.',
  ca: 'Almenys un recorregut oficial a peu ha de tenir 4 km o més.',
  lb: 'Op d’mannst eng offiziell Wanderstreck muss 4 km oder méi laang sinn.',
  ga: 'Caithfidh ceann amháin ar a laghad de na bealaí siúil oifigiúla a bheith 4 km ar a laghad.',
  mt: 'Mill-inqas rotta uffiċjali waħda għall-mixi jrid ikollha tul ta’ 4 km jew aktar.',
  tr: 'Resmî yürüyüş parkurlarından en az biri 4 km veya daha uzun olmalıdır.',
  rm: 'Almain in percurs uffizial da viandar sto esser lung 4 km u dapli.',
  cnr: 'Najmanje jedna zvanična pješačka staza mora biti duga barem 4 km.',
  nn: 'Minst éi offisiell turrute må vere 4 km eller lengre.',
  uk: 'Принаймні один офіційний пішохідний маршрут має бути завдовжки щонайменше 4 km.',
  ru: 'Длина хотя бы одного официального пешего маршрута должна составлять не менее 4 km.',
}

export function calendarMinimumDistanceMessage(locale: string) {
  return minimumDistanceMessages[isLocale(locale) ? locale : fallbackLocale]
}
