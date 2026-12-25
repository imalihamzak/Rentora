import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './app.css'
import App from './App'
import './controls.css'

// The first request creates a server session. Avoid a second bootstrap in development.
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, networkMode: 'always', refetchOnReconnect: true } },
})
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  </BrowserRouter>,
)
