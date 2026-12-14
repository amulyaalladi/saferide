import { useEffect, useState } from 'react'
import { useApp } from '../../store/AppContext'
import { Avatar, Empty, cx } from '../../components/ui'

/** Children linked to the signed-in parent plus the currently selected child. */
export function useMyChildren() {
  const { db, currentUser } = useApp()
  const children = db.students.filter((s) => s.parentId === currentUser.id)
  const [selectedId, setSelectedId] = useState(() => sessionStorage.getItem('saferide-child'))
  const selected = children.find((c) => c.id === selectedId) ?? children[0] ?? null

  useEffect(() => {
    if (selected) sessionStorage.setItem('saferide-child', selected.id)
  }, [selected])

  return { children, selected, select: setSelectedId }
}

export function ChildPicker({ items, selected, onSelect }) {
  if (items.length < 2) return null
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {items.map((c) => (
        <button
          key={c.id}
          onClick={() => onSelect(c.id)}
          className={cx(
            'flex items-center gap-2 rounded-full py-1 pl-1 pr-4 text-sm font-medium ring-1 transition',
            selected?.id === c.id ? 'bg-accent-600 text-white ring-accent-600' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50',
          )}
        >
          <Avatar name={c.name} src={c.photo} size="sm" />
          {c.name}
        </button>
      ))}
    </div>
  )
}

export function NoChildren() {
  return (
    <Empty
      icon="🎒"
      title="No child linked to your account yet"
      text="The school admin or bus driver links students using the parent email. Ask them to add your email to your child's record."
    />
  )
}
