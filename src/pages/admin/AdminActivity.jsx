import { useState } from 'react'
import { useApp } from '../../store/AppContext'
import { NOTIFICATION_STYLE } from '../../components/Notifications'
import { Badge, Card, Empty, PageHeader, Segmented } from '../../components/ui'
import { fmtDateTime } from '../../lib/utils'

const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'near', label: '1 km alerts' },
  { value: 'dropped', label: 'Drops' },
  { value: 'boarded', label: 'Boarding' },
  { value: 'absent', label: 'Absences' },
  { value: 'info', label: 'System' },
]

const ROLE_COLOR = { parent: 'indigo', driver: 'amber', admin: 'green' }

export default function AdminActivity() {
  const { db } = useApp()
  const [type, setType] = useState('all')
  const users = Object.fromEntries(db.users.map((u) => [u.id, u]))
  const list = (type === 'all' ? db.notifications : db.notifications.filter((n) => n.type === type)).slice(0, 200)

  return (
    <>
      <PageHeader title="Activity log" subtitle="Every notification sent to parents, drivers and admins." />
      <Card>
        <div className="mb-4 overflow-x-auto">
          <Segmented value={type} onChange={setType} options={TYPES} />
        </div>
        {list.length === 0 ? (
          <Empty icon="📜" title="No activity yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((n) => {
                  const u = users[n.userId]
                  return (
                    <tr key={n.id} className="align-top">
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-500">{fmtDateTime(n.createdAt)}</td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <p className="font-medium">{u?.name ?? 'Deleted user'}</p>
                        {u && (
                          <Badge color={ROLE_COLOR[u.role]} className="capitalize">
                            {u.role}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium">
                          {(NOTIFICATION_STYLE[n.type] ?? NOTIFICATION_STYLE.info).icon} {n.title}
                        </p>
                        <p className="text-slate-500">{n.message}</p>
                      </td>
                      <td className="py-3">{n.read ? <Badge>Read</Badge> : <Badge color="blue">Unread</Badge>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
