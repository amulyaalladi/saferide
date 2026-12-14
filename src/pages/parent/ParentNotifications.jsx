import { useState } from 'react'
import { useApp } from '../../store/AppContext'
import { NotificationItem, NotificationPermission } from '../../components/Notifications'
import { Button, Card, Empty, PageHeader, Segmented } from '../../components/ui'
import AlertPreferences from '../../components/AlertPreferences'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'near', label: 'Distance alerts' },
  { value: 'dropped', label: 'Dropped' },
  { value: 'boarded', label: 'Boarded' },
  { value: 'absent', label: 'Absent' },
]

export default function ParentNotifications() {
  const { db, currentUser, markNotificationsRead } = useApp()
  const [filter, setFilter] = useState('all')
  const mine = db.notifications.filter((n) => n.userId === currentUser.id)
  const list = filter === 'all' ? mine : mine.filter((n) => n.type === filter)
  const unread = mine.some((n) => !n.read)

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <>
            <NotificationPermission />
            <Button variant="secondary" size="sm" disabled={!unread} onClick={() => markNotificationsRead(currentUser.id)}>
              Mark all read
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <div className="mb-4 overflow-x-auto">
          <Segmented value={filter} onChange={setFilter} options={FILTERS} />
        </div>
        {list.length ? (
          <div className="space-y-2">
            {list.map((n) => (
              <NotificationItem key={n.id} n={n} />
            ))}
          </div>
        ) : (
          <Empty icon="🔕" title="Nothing here yet" text="Alerts appear here based on your alert preferences, and when your child boards or is dropped." />
        )}
      </Card>
      <div>
        <AlertPreferences />
      </div>
      </div>
    </>
  )
}
