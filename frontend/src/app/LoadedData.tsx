import { Outlet } from 'react-router'
import { ErrorState } from '@/app/ErrorState'
import { CrmContext, useLoadCrm } from '@/crm/queries'

/** Holds back the screens until the records have loaded, so none of them has to handle missing data. */
export function LoadedData() {
  const { crm, failed, retry } = useLoadCrm()
  if (crm) {
    return (
      <CrmContext value={crm}>
        <Outlet />
      </CrmContext>
    )
  }
  if (failed) return <ErrorState onRetry={retry} />
  return (
    <p role="status" className="text-ink-muted">
      Loading…
    </p>
  )
}
