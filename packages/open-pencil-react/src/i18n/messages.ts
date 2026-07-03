export const commandMessageDefaults = {
  undo: "Undo",
  redo: "Redo",
  selectAll: "Select all",
  duplicate: "Duplicate",
  delete: "Delete",
  group: "Group",
  groupSelection: "Group selection",
  frameSelection: "Frame selection",
  ungroup: "Ungroup",
  createComponent: "Create component",
  createComponentSet: "Create component set",
  createInstance: "Create instance",
  detachInstance: "Detach instance",
  goToMainComponent: "Go to main component",
  addAutoLayout: "Add auto layout",
  bringToFront: "Bring to front",
  sendToBack: "Send to back",
  showHide: "Show/Hide",
  lockUnlock: "Lock/Unlock",
  unionSelection: "Union selection",
  subtractSelection: "Subtract selection",
  intersectSelection: "Intersect selection",
  excludeSelection: "Exclude selection",
  flattenSelection: "Flatten",
  outlineText: "Outline text",
  outlineStroke: "Outline stroke",
  booleanOperations: "Boolean operations",
  flipHorizontal: "Flip horizontal",
  flipVertical: "Flip vertical",
  moveToPage: "Move to page",
  zoomTo100: "Zoom to 100%",
  zoomToFit: "Zoom to fit",
  zoomToSelection: "Zoom to selection",
} as const

export const menuMessageDefaults = {
  file: "File",
  edit: "Edit",
  view: "View",
  object: "Object",
  arrange: "Arrange",
  text: "Text",
  new: "New",
  open: "Open...",
  save: "Save",
  saveAs: "Save as...",
  exportSelection: "Export selection...",
  autosave: "Auto-save to local file",
  closeTab: "Close tab",
  copy: "Copy",
  paste: "Paste",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeAuto: "Auto",
  profiler: "Performance profiler",
  language: "Language",
  checkUpdates: "Check for updates...",
  moveToPage: "Move to page",
  createInstance: "Create instance",
  hide: "Hide",
  show: "Show",
  lock: "Lock",
  unlock: "Unlock",
  cut: "Cut",
  front: "Front",
  back: "Back",
  toggleUI: "Toggle UI",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  strikethrough: "Strikethrough",
  pasteHere: "Paste here",
  pasteToReplace: "Paste to replace",
  copyPasteAs: "Copy/Paste as",
  copyAsText: "Copy as text",
  copyAsSVG: "Copy as SVG",
  copyAsPNG: "Copy as PNG",
  copyAsJSX: "Copy as JSX",
  copyNodeId: "Copy node ID",
  copyXPath: "Copy XPath",
  booleanOperations: "Boolean operations",
  arrangeAlignLeft: "Align left",
  arrangeAlignCenter: "Align center",
  arrangeAlignRight: "Align right",
  arrangeAlignTop: "Align top",
  arrangeAlignMiddle: "Align middle",
  arrangeAlignBottom: "Align bottom",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
} as const

export const toolMessageDefaults = {
  select: "Select",
  hand: "Hand",
  frame: "Frame",
  section: "Section",
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
  polygon: "Polygon",
  star: "Star",
  text: "Text",
  pen: "Pen",
} as const

export const panelMessageDefaults = {
  inspector: "Inspector",
  noSelection: "No selection",
  multiSelection: "Multiple selection",
  position: "Position",
  appearance: "Appearance",
  layout: "Layout",
  typography: "Typography",
  fill: "Fill",
  stroke: "Stroke",
  effects: "Effects",
  variables: "Variables",
  x: "X",
  y: "Y",
  width: "W",
  height: "H",
  rotation: "Rotation",
  opacity: "Opacity",
  visible: "Visible",
  hidden: "Hidden",
  cornerRadius: "Corner",
  independentCorners: "Independent corners",
  fontFamily: "Font",
  fontSize: "Size",
  fontWeight: "Weight",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  strikethrough: "Strike",
  color: "Color",
  strokeWeight: "Weight",
  mixed: "Mixed",
  bindVariable: "Bind variable",
  unbindVariable: "Unbind variable",
  addFill: "Add fill",
  addStroke: "Add stroke",
  addEffect: "Add effect",
} as const

export const messageDefaults = {
  commands: commandMessageDefaults,
  menu: menuMessageDefaults,
  panels: panelMessageDefaults,
  tools: toolMessageDefaults,
} as const

type MessageMap<T extends Record<string, string>> = {
  [K in keyof T]: string
}

export type CommandMessages = MessageMap<typeof commandMessageDefaults>
export type MenuMessages = MessageMap<typeof menuMessageDefaults>
export type PanelMessages = MessageMap<typeof panelMessageDefaults>
export type ToolMessages = MessageMap<typeof toolMessageDefaults>

export type OpenPencilMessages = {
  commands: CommandMessages
  menu: MenuMessages
  panels: PanelMessages
  tools: ToolMessages
}

export type OpenPencilMessageOverrides = {
  commands?: Partial<CommandMessages>
  menu?: Partial<MenuMessages>
  panels?: Partial<PanelMessages>
  tools?: Partial<ToolMessages>
}
