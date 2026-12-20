import { Menu, Tray, nativeImage } from 'electron'

export function createTray(options: {
  iconPath: string
  onOpen: () => void
  onCompact: () => void
  onQuit: () => void
}): Tray {
  const tray = new Tray(nativeImage.createFromPath(options.iconPath))
  tray.setToolTip('Nunu')

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Open Nunu', click: () => options.onOpen() },
    { label: 'Compact Orb', click: () => options.onCompact() },
    { type: 'separator' },
    { label: 'Quit Nunu', click: () => options.onQuit() },
  ])
  tray.setContextMenu(contextMenu)
  tray.on('click', options.onOpen)

  return tray
}
