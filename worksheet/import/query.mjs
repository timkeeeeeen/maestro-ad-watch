const find = selector => document.querySelector(selector)
const brand = find('#brand'), network = find('#network'), preview = find('textarea')
const status = find('#state'), download = find('#download'), copy = find('button[type=submit]')
let template = ''
function build() {
  const name = brand.value.trim()
  const safe = name && !/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/u.test(name)
  const ok = template && safe && ['meta', 'linkedin'].includes(network.value)
  copy.disabled = download.disabled = !ok
  if (!ok) {
    preview.value = ''
    status.textContent = template ? 'Enter a company name on one line.' : 'Query unavailable. Reload this page to try again.'
    return
  }
  // Encode the M string literal. A replacement function keeps $ sequences literal.
  const literal = name.replaceAll('#', '#(#)').replaceAll('"', '""')
  preview.value = template.replace('Network = "linkedin"', () => 'Network = "' + network.value + '"')
    .replace('Company = "HubSpot"', () => 'Company = "' + literal + '"')
  status.textContent = 'Ready for ' + name + ' on ' + network.selectedOptions[0].text + '.'
}
find('form').addEventListener('input', build)
find('form').addEventListener('submit', async event => {
  event.preventDefault()
  build()
  if (copy.disabled) return
  try {
    await navigator.clipboard.writeText(preview.value)
    status.textContent = 'Copied. Paste into Advanced Editor in Power Query.'
  } catch {
    find('details').open = true
    preview.focus()
    preview.select()
    status.textContent = 'Copy the selected query below.'
  }
})
download.addEventListener('click', () => {
  build()
  if (download.disabled) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([preview.value], {type:'text/plain;charset=utf-8'}))
  link.download = 'Maestro-' + network.value + '.pq'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  status.textContent = 'Open the .pq file in a text editor to copy the query.'
})
try {
  const r = await fetch('../../examples/power-query/Maestro.pq')
  if (!r.ok) throw new Error()
  const text = await r.text()
  if (text.includes('Company = "HubSpot"') && text.includes('Network = "linkedin"')) template = text
} catch { template = '' } finally { build() }
