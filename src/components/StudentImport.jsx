import { useState } from 'react'
import { useApp } from '../store/AppContext'
import { Badge, Button, Modal } from './ui'
import { isValidCoord } from '../lib/geo'
import { isEmail, parseCSV } from '../lib/utils'

const COLUMNS = ['name', 'grade', 'rollNo', 'parentName', 'parentEmail', 'parentPhone', 'address', 'lat', 'lng']
const TEMPLATE = `${COLUMNS.join(',')}\nAarav Sharma,4-B,4B12,Priya Sharma,priya@parent.com,+91 98480 11111,"Flat 12, Sunrise Apartments",17.4254,78.4153\n`

function toRows(text, busId) {
  const table = parseCSV(text)
  if (!table.length) return []
  const header = table[0].map((h) => h.trim().toLowerCase())
  const idx = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c.toLowerCase())]))
  return table.slice(1).map((cells, i) => {
    const get = (c) => (idx[c] >= 0 ? (cells[idx[c]] ?? '').trim() : '')
    const lat = parseFloat(get('lat'))
    const lng = parseFloat(get('lng'))
    const errors = []
    if (!get('name')) errors.push('name missing')
    if (!isValidCoord(lat, lng)) errors.push('invalid lat/lng')
    if (get('parentEmail') && !isEmail(get('parentEmail'))) errors.push('bad email')
    return {
      line: i + 2,
      errors,
      data: {
        name: get('name'),
        grade: get('grade'),
        rollNo: get('rollNo'),
        parentName: get('parentName'),
        parentEmail: get('parentEmail'),
        parentPhone: get('parentPhone'),
        busId,
        home: { address: get('address'), lat, lng },
      },
    }
  })
}

export default function StudentImport({ open, onClose, busId }) {
  const { importStudents, toast } = useApp()
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const valid = rows.filter((r) => !r.errors.length)

  const onFile = async (file) => {
    if (!file) return
    setFileName(file.name)
    setRows(toRows(await file.text(), busId))
  }

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'students-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const doImport = async () => {
    const res = await importStudents(valid.map((r) => r.data))
    if (res.ok) {
      toast(`${res.count} students imported.`, 'success')
      setRows([])
      setFileName('')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import students from CSV"
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={doImport} disabled={!valid.length}>
            Import {valid.length || ''} students
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Columns: <code className="rounded bg-slate-100 px-1 text-xs">{COLUMNS.join(', ')}</code>. The first row must be the header.
        </p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-accent-700">
            📄 Choose CSV file
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files[0])} />
          </label>
          <Button variant="secondary" onClick={downloadTemplate}>
            ⬇ Download template
          </Button>
          {fileName && <span className="self-center text-sm text-slate-500">{fileName}</span>}
        </div>

        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Parent email</th>
                  <th className="px-3 py-2">Location</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.line}>
                    <td className="px-3 py-2 text-slate-400">{r.line}</td>
                    <td className="px-3 py-2 font-medium">{r.data.name || '—'}</td>
                    <td className="px-3 py-2">{r.data.grade}</td>
                    <td className="px-3 py-2">{r.data.parentEmail}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{r.data.home.address || `${r.data.home.lat}, ${r.data.home.lng}`}</td>
                    <td className="px-3 py-2">{r.errors.length ? <Badge color="red">{r.errors.join(', ')}</Badge> : <Badge color="green">Ready</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}
