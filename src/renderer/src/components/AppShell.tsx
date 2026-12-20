import type { JSX, ReactNode } from 'react'
import type { CoreState } from '@shared/theme'
import { useSettingsStore } from '../stores/settingsStore'
import { FxLayer } from './FxLayer'
import { NavRail } from './NavRail'
import { TitleBar } from './TitleBar'
import '../styles/app-shell.css'

export interface AppShellProps {
  children: ReactNode
  coreState: CoreState
}

export function AppShell({ children, coreState }: AppShellProps): JSX.Element {
  const fx = useSettingsStore((state) => state.settings.appearance.fx)

  return (
    <div className="app-root">
      <FxLayer fx={fx} coreState={coreState} />
      <TitleBar />
      <div className="app-body">
        <NavRail coreState={coreState} />
        <main className="stage">{children}</main>
      </div>
    </div>
  )
}
