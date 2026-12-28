export function downloadEventCsvTemplate() {
  const csv = [
    'title,event_date,city,country,brand,distances,description,official_url',
    '"Ultramarsch Potsdam","2026-04-18","Potsdam","Deutschland","Ultramarsch","55;100","Offizielles Ultramarsch Event 2026","https://example.com/event"',
    '"Mammutmarsch Madrid 2026","2026-11-21","Madrid","Spanien","Mammutmarsch","30;50;100","Offizielles Mammutmarsch Event 2026","https://example.com/event"',
  ].join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.setAttribute('download', 'ultimate-events-template.csv')
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  window.URL.revokeObjectURL(url)
}
