// DO NOT MODIFY — src/auth/ is off-limits per CLAUDE.md without explicit confirmation
import { useContext } from 'react'
import { AuthContext } from './AuthProvider'

export function useAuth() {
  return useContext(AuthContext)
}
