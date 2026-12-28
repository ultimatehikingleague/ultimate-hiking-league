export type CalendarPhoto = {
  file: string
  title: string
  author: string
  source: string
  license: keyof typeof calendarPhotoLicenses
  edits?: string
  sourceLabel?: string
  illustrative?: boolean
}

export const calendarPhotoLicenses = {
  UHL: '',
  'UHL Rights': '',
  'PDM 1.0': 'https://creativecommons.org/publicdomain/mark/1.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
}
