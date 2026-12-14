import BusEditor from '../../components/BusEditor'
import { PageHeader } from '../../components/ui'
import { NoBus, useMyBus } from './shared'

export default function DriverBus() {
  const { bus } = useMyBus()
  return (
    <>
      <PageHeader title="Bus details" subtitle="Keep your bus information, photos and route up to date." />
      {bus ? <BusEditor bus={bus} /> : <NoBus />}
    </>
  )
}
