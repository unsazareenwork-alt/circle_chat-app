import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ChatsList from './pages/ChatsList'
import NewChat from './pages/NewChat'
import ChatWindow from './pages/ChatWindow'

function ProtectedRoute({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="text-center mt-10 text-muted font-mono text-sm">Loading...</p>
  if (!session) return <Navigate to="/login" />
  return children
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/chats" element={<ProtectedRoute><ChatsList /></ProtectedRoute>} />
          <Route path="/chats/new" element={<ProtectedRoute><NewChat /></ProtectedRoute>} />
          <Route path="/chats/:chatId" element={<ProtectedRoute><ChatWindow /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App