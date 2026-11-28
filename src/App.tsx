import { useCallback, useEffect, useState } from 'react'
import { StoreProvider } from './store/store'
import { CrayonDefs, ToastView } from './components/ui'
import { QuickAdd, TabBar, TAB_ROUTES, type Route } from './components/nav'
import type { TxKind } from './store/store'
import Home from './screens/Home'
import Ledger from './screens/Ledger'
import Save from './screens/Save'
import Me from './screens/Me'
import Journey from './screens/Journey'
import Bonus from './screens/Bonus'
import AddDebt from './screens/AddDebt'
import Couple from './screens/Couple'

const ROUTES: Route[] = ['home', 'ledger', 'save', 'me', 'journey', 'bonus', 'add-debt', 'couple']
const fromHash = (): Route => { const h = location.hash.replace('#', '').split('=')[0] as Route; return ROUTES.includes(h) ? h : 'home' }

function Shell() {
  const [route, setRoute] = useState<Route>(fromHash)
  const [quick, setQuick] = useState<TxKind | null>(null)
  useEffect(() => { const f = () => setRoute(fromHash()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const go = useCallback((r: Route) => { location.hash = r; setRoute(r); window.scrollTo({ top: 0 }) }, [])
  const screen = {
    home: <Home go={go} />, ledger: <Ledger />, save: <Save />, me: <Me go={go} />,
    journey: <Journey go={go} />, bonus: <Bonus go={go} />, 'add-debt': <AddDebt go={go} />, couple: <Couple go={go} />
  }[route]
  return (
    <div className="app">
      <CrayonDefs />
      <main key={route}>{screen}</main>
      {TAB_ROUTES.includes(route) && <TabBar route={route} go={go} quick={setQuick} />}
      {quick && <QuickAdd kind={quick} onClose={() => setQuick(null)} />}
      <ToastView />
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
