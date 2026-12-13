import { AccountMenu } from './AccountMenu'
import { NotificationsBell } from './NotificationsBell'

/** The top-right cluster, the same on every page: notifications and your account. */
export function TopActions() {
  return (
    <div className="top-right">
      <NotificationsBell />
      <AccountMenu />
    </div>
  )
}
