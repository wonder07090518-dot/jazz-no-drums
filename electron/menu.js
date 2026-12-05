export function menuTemplate({ platform = process.platform, help = () => {} } = {}) {
  const edit = { label: '编辑', submenu: [ ['撤销','undo'], ['重做','redo'], ['剪切','cut'], ['复制','copy'], ['粘贴','paste'], ['全选','selectAll'] ].map(([label, role]) => ({label, role})) };
  const view = { label: '视图', submenu: [ ['重新载入','reload'], ['开发者工具','toggleDevTools'], ['放大','zoomIn'], ['缩小','zoomOut'], ['实际大小','resetZoom'], ['全屏','togglefullscreen'] ].map(([label, role]) => ({label, role})) };
  const windowMenu = { label: '窗口', submenu: [ ['最小化','minimize'], ['缩放','zoom'], ['关闭','close'] ].map(([label, role]) => ({label, role})) };
  const application = { label: '无鼓爵士伴奏', submenu: [ {label:'关于无鼓爵士伴奏',role:'about'}, {label:'隐藏无鼓爵士伴奏',role:'hide'}, {label:'退出无鼓爵士伴奏',role:'quit'} ] };
  return [application, edit, view, windowMenu, {label:'帮助', submenu:[{label:'使用帮助', click:help}]}];
}
export function contextMenuTemplate() { return [['剪切','cut'],['复制','copy'],['粘贴','paste'],['全选','selectAll']].map(([label,role])=>({label,role})); }
