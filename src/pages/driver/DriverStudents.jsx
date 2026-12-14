import { useState } from 'react'
import StudentImport from '../../components/StudentImport'
import StudentTable from '../../components/StudentTable'
import { Button, Card, PageHeader } from '../../components/ui'
import { NoBus, useMyBus } from './shared'

export default function DriverStudents() {
  const { bus, students } = useMyBus()
  const [importing, setImporting] = useState(false)

  return (
    <>
      <PageHeader
        title="Students"
        subtitle={bus ? `${students.length} of ${bus.capacity || '?'} seats used on ${bus.number}` : undefined}
        actions={bus && <Button variant="secondary" onClick={() => setImporting(true)}>📄 Import CSV</Button>}
      />
      {bus ? (
        <Card>
          <StudentTable students={students} busId={bus.id} busLocked />
        </Card>
      ) : (
        <NoBus />
      )}
      {bus && <StudentImport open={importing} onClose={() => setImporting(false)} busId={bus.id} />}
    </>
  )
}
