import { App, TFile } from "obsidian";
import MdPlus from "../main";
import { Prec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';











export const resolveEditorClass = (plugin: MdPlus) => {
  if (plugin.cachedEditorClass !== undefined) return plugin.cachedEditorClass;
  plugin.cachedEditorClass = null;
  let temp = null;
  try {
    //@ts-ignore
    const registry = plugin.app.embedRegistry
    const createMdEmbed = registry?.embedByExtension?.md;
    if (!createMdEmbed) return null;

    temp = createMdEmbed(
      {app: plugin.app, containerEl: document.createElement("div"), state: {}},
      //@ts-ignore
      null,
      "",
    );
    temp.load();
    //@ts-ignore
    temp.editable = true;
    //@ts-ignore
    temp.showEditor();
    //@ts-ignore
    if (temp.editMode) {
        //@ts-ignore
      const proto = Object.getPrototypeOf(Object.getPrototypeOf(temp.editMode));
      const ctor = proto?.constructor;
      if (typeof ctor === "function") {
        plugin.cachedEditorClass = ctor
      }
    }
  } catch {
    plugin.cachedEditorClass = null;
  } finally {
    try {
      temp?.unload();
    } catch {
      // Best-effort cleanup when probing an unsupported internal API.
    }
  }
  return plugin.cachedEditorClass;
}








export const createColumnEditor = (containerEl: HTMLElement, content: string, view: any, file: TFile, column: any, type: string, plugin: MdPlus) => {
   
  if (plugin.activeEditor) {
    saveAndUnloadEditor(plugin)
  }
  
  

  const EditorClass = resolveEditorClass(plugin)
  if (!EditorClass) return


  class EmbeddedColumnEditor extends EditorClass {
    constructor(app: App, containerEl: HTMLElement, owner: any, cmView: any, columnData: any, type: string, contextFile: TFile, content: string) {
      super(app, containerEl, owner)
      this.cmView = cmView
      this.columnData = columnData
      this.type = type
      this.contextFile = contextFile
      this.prevContent = content
    }

    buildLocalExtensions() {
      const extensions = super.buildLocalExtensions();

      extensions.push(
        Prec.highest(
          EditorView.domEventHandlers({
            focusin: (evt) => {
              evt.stopPropagation();
              evt.win.setTimeout(() => {
                if (this.cm.hasFocus) {
                  this.app.workspace.activeEditor = owner
                  plugin.activeEditor.focused = true
                }
              });
              return false;
            },


            blur: (e) => {
              setTimeout(() => {
                let active = this.containerEl.doc.activeElement
                if (plugin.activeEditor && active instanceof Element) {
                  let isMenu = active.closest(".menu");
                  let isModal = active.closest(".modal-container")
                  if (!this.containerEl.contains(active)) {
                    if (!isMenu && !isModal) {

                      saveAndUnloadEditor(plugin)
                      
                    } else if (!this.cm.hasFocus) {
                      plugin.activeEditor.focused = false
                    }
                  } 
                } 
              }, 200)
            }
          }),
        ),
      )

       return extensions
    }
  }

  let instance: any = null;
  const contextFile = plugin.app.workspace.getActiveFile() as TFile

 


  const owner = {
    app: plugin.app,
    scroll: 0,
    editMode: null,
    showSearch: () => {},
    toggleMode: () => {},
    onMarkdownScroll: () => {},
    getMode: () => "source",
    get editor() {
      return instance?.editor;
    },
    get file() {
      return file;
    },
    get path() {
      return file?.path ?? "";
    },
  };

  plugin.activeEditor = new EmbeddedColumnEditor(plugin.app, containerEl, owner, view, column, type, contextFile, content);

  instance = plugin.activeEditor
  owner.editMode = plugin.activeEditor
  plugin.activeEditor.load();
  plugin.activeEditor.set(content.trimEnd());


  plugin.activeEditor.focus()
  let editor = plugin.activeEditor.editor
  let lastLine = editor.lastLine()
  let lastLineText = editor.getLine(lastLine)
  editor.setSelection({line: lastLine, ch: lastLineText.length})


   
}
























export const saveColumnContent = (newContent: string, view: any, column: any) => {
    let transaction = view.state.update({
      changes: [
        { from: column.from, to: column.to },
        { from: column.from, insert: newContent }
      ]
    })
    view.dispatch(transaction)

    
}



export const saveAndUnloadEditor = (plugin: MdPlus) => {
  let {containerEl, cmView, columnData, type} = plugin.activeEditor
  if (type == "column") {
      saveAndUnloadCalloutColumnEditor(containerEl, cmView, columnData, plugin)
  } else if (type == "embed") {
      saveAndUnloadEmbedEditor(containerEl, plugin)
  } else if (type == "callout") {
    saveAndUnloadCalloutContentEditor(containerEl, cmView, columnData, plugin);
  } else if (type == "callout-title") {
    saveAndUnloadCalloutTitleEditor(containerEl, cmView, columnData, plugin);
  }
}


var saveAndUnloadCalloutContentEditor = (containerEl: HTMLElement, view: any, column: any, plugin: MdPlus) => {
  let prevContent = plugin.activeEditor.prevContent;
  let editorValue = plugin.activeEditor.editor.getValue();
  let newContent = "> " + editorValue.trim().replaceAll("\n", "\n> ");
  plugin.activeEditor.unload();
  let parentEl = containerEl.parentElement;

  parentEl?.classList.remove("is-editing");
  parentEl?.classList.remove("is-editing-content");
  containerEl.remove();
  plugin.activeEditor = null;
  if (editorValue.trim() != prevContent.trim()) {
    saveColumnContent(newContent, view, column);
  }

}



var saveAndUnloadCalloutTitleEditor = (containerEl: HTMLElement, view: any, column: any, plugin: MdPlus) => {
  let prevContent = plugin.activeEditor.prevContent;
  let editorValue = plugin.activeEditor.editor.getValue();
  let newContent = " " + editorValue.trim().replaceAll("\n", "");
  plugin.activeEditor.unload();
  let parentEl = containerEl.parentElement;

  parentEl?.classList.remove("is-editing");
  parentEl?.classList.remove("is-editing-title");
  containerEl.remove();
  plugin.activeEditor = null;
  if (editorValue.trim() != prevContent.trim()) {
    saveColumnContent(newContent, view, column);
  }

}



export const saveAndUnloadCalloutColumnEditor = (containerEl: HTMLElement, view: any, column: any, plugin: MdPlus) => {

  let prevContent = plugin.activeEditor.prevContent
  let editorValue = plugin.activeEditor.editor.getValue()
  let newContent = ">> " + editorValue.trim().replaceAll("\n", "\n>> ")

  plugin.activeEditor.unload()
  let parentEl = containerEl.parentElement
  parentEl?.classList.remove("is-editing")
  containerEl.remove()
  plugin.activeEditor = null


  if (editorValue.trim() != prevContent.trim()) {
    saveColumnContent(newContent, view, column)
  }
  
}





export const saveAndUnloadEmbedEditor = (containerEl: HTMLElement, plugin: MdPlus) => {

  let prevContent = plugin.activeEditor.prevContent || ""
  let editorValue = plugin.activeEditor.editor.getValue()
  editorValue = editorValue.trimEnd() + "\n\n"
  let file = plugin.activeEditor.file

  plugin.activeEditor.unload()
  let parentEl = containerEl.parentElement
  parentEl?.classList.remove("is-editing")
  containerEl.remove()
  plugin.activeEditor = null

  if (prevContent != editorValue) {
    plugin.app.vault.process(file, content => {

      let fmText = ""
      let fmMatch = content.match(/^---\n.*?\n---\n/msgi)
      if (fmMatch) {
        fmText = fmMatch[0]
        content = content.replace(fmText, "")
      }
        return fmText + content.replace(prevContent, editorValue)
    })
  }
}




