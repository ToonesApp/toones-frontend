import { Link } from 'react-router-dom'
import { getToken } from '../../../lib/api'
import { AccountMenu } from './AccountMenu'
import { NotificationsBell } from './NotificationsBell'

/** The top-right cluster, the same on every page: notifications and your account. A guest sees Sign in / Sign up instead, never an account. */
export function TopActions() {
  if (!getToken()) {
    return (
      <div className="top-right top-right--guest">
        <Link className="ui-btn ui-press ui-btn--ghost" to="/auth">Sign in</Link>
        <Link className="ui-btn ui-press ui-btn--primary" to="/auth">Sign up</Link>
      </div>
    )
  }

  return (
    <div className="top-right">
      <NotificationsBell />
      <AccountMenu />
    </div>
  )
}
