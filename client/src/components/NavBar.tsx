import { useLocation, Link } from 'react-router-dom'
import { cn } from '../lib/utils'

const links = [
  { to: '/', label: 'Upload' },
  { to: '/runs', label: 'Runs' },
  { to: '/reports', label: 'Reports' },
]

export default function NavBar() {
  const { pathname } = useLocation()

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 bg-slate-900 text-white flex items-center px-4 shadow-md">
      <Link to="/" className="font-bold text-lg mr-8 shrink-0">
        SAP Ticket Analyser
      </Link>
      <div className="flex items-center gap-1">
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={cn(
              'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
              pathname === link.to
                ? 'bg-slate-700 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800',
            )}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
