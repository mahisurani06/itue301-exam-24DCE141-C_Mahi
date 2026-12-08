import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

function NavBar() {
  const { user, role, logout } = useAuth()

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="MediSlot home">
        MediSlot
      </Link>
      <nav className="site-nav" aria-label="Main navigation">
        {user ? (
          <>
            <Link to="/book">Book appointment</Link>
            <Link to="/my-appointments">My appointments</Link>
            {role === 'doctor' && <Link to="/doctor">Doctor panel</Link>}
            <button className="link-button" type="button" onClick={logout}>
              Log out
            </button>
          </>
        ) : (
          <Link to="/">Log in</Link>
        )}
      </nav>
    </header>
  )
}

export default NavBar
