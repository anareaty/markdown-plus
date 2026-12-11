
import { TFile } from "obsidian";
import MdPlus from "../main";
import { createColumnEditor, saveAndUnloadCalloutColumnEditor } from "../utils/editor";





















export const registerCalloutPostProcessor = (plugin: MdPlus) => {
    plugin.registerMarkdownPostProcessor((el, ctx) => {

    let callout = el.find(".callout[data-callout='columns']")
    let normalCallout = el.find(".callout")

    if (callout) {

      el.onclick = (e) => {
        if (e.target instanceof HTMLElement && !e.target.closest("input[type='checkbox']")) {
          e.stopPropagation()
        }
      }

      

      let columns = callout.findAll(".callout[data-callout='col']")

      let calloutEl = el.parentElement

      if (calloutEl && calloutEl.classList.contains("cm-callout")) {

        calloutEl.classList.add("columns")
        
        let columnsMeta = callout.getAttribute("data-callout-metadata")
        if (columnsMeta) {
          calloutEl.setAttribute("data-columns-meta", columnsMeta)
        }
        
      }

      


      for (let i = 0; i < columns.length; i++) {
        let columnCol = columns[i]!
        let columnWidth = 0
        let meta = columnCol.getAttribute("data-callout-metadata")

        if (meta) {
          let width = Number(meta)
          if (Number.isFinite(width)) {
            columnWidth = width
            columnCol.classList.add("fixed-width")
            columnCol.style.flex = `0 0 ${columnWidth}%`
          }
        }




        if (calloutEl && calloutEl.classList.contains("cm-callout")) {


          


          let resizer = columnCol.createEl("div")
          resizer.classList.add("column-resizer")

          let startX = 0;
          let startWidth = 0;
          

          const mouseDownHandler = function (e: MouseEvent) {

            if (plugin.activeEditor) {
              let {containerEl, cmView, columnData} = plugin.activeEditor
              saveAndUnloadCalloutColumnEditor(containerEl, cmView, columnData, plugin)
            }

            startX = e.clientX;
            startWidth = columnCol.getBoundingClientRect().width;
            document.addEventListener('mousemove', mouseMoveHandler);
            document.addEventListener('mouseup', mouseUpHandler);
          }


          const mouseMoveHandler = function (e: MouseEvent) {
            resizer.classList.add("is-dragging")
            callout.classList.add("is-resized")
            let takenWidth = 0
            let containerWidth = callout.getBoundingClientRect().width

            columns.forEach((item, ind) => {
              let w = item.getBoundingClientRect().width

              if (ind != i) {
                if (ind < i || item.classList.contains("fixed-width")) {
                  takenWidth = takenWidth + w
                } else if (ind > i) {
                  takenWidth = takenWidth + 160
                }
              }
            })

            let availiablewidth = containerWidth - takenWidth
            const dx = e.clientX - startX;
            let newWidth = startWidth + dx
            if (newWidth < 160) newWidth = 160
            if (newWidth > availiablewidth) newWidth = availiablewidth
            let percentWidth = Math.ceil(newWidth * 100 / containerWidth)

            columnCol.style.flex = `0 0 ${percentWidth}%`;
            columnCol.classList.add("fixed-width")
            columnWidth = percentWidth
          }



          const mouseUpHandler = function () {
            document.removeEventListener('mousemove', mouseMoveHandler);
            document.removeEventListener('mouseup', mouseUpHandler);
            resizer.classList.remove("is-dragging")
            callout.classList.remove("is-resized")

            //@ts-ignore
            const widget = (calloutEl.cmTile?.widget ?? calloutEl.cmView?.widget)

            if (widget) {
              let text = widget.text
              let lines = text.split("\n")
              let columnCount = 0
              let posStart = widget.start
              let posEnd = posStart

              for (let k = 0; k < lines.length; k++) {
                let line = lines[k]

                if (line.match(/^>\s*>\s*\[\!col\]\s*$/) || line.match(/^>\s*>\s*\[\!col\s*|\s*d+\s*\]\s*$/)) {
                  if (columnCount == i) {
                    posEnd = posStart + line.length
                    break
                  }
                  columnCount++
                }

                posStart = posStart + line.length + 1
              }

              if (Number.isFinite(columnWidth)) {
                let newColLine = `>> [!col| ${columnWidth}]`
                let editorView = widget.editor.cm

                let transaction = editorView.state.update({
                  changes: [
                    { from: posStart, to: posEnd },
                    { from: posStart, insert: newColLine }
                  ]
                });
                editorView.dispatch(transaction)
              }
            }

          }

          resizer.addEventListener('mousedown', mouseDownHandler)







          


          columnCol.ondblclick = (e) => {
            e.preventDefault()
            e.stopPropagation()


            //@ts-ignore
            const widget = (calloutEl.cmTile?.widget ?? calloutEl.cmView?.widget)
            if (widget) {

              if (columnCol.classList.contains("is-editing")) return
              columnCol.classList.add("is-editing")

              let contentEl = columnCol.find(".callout-content")
              let editorContainer = columnCol.createEl("div", {cls: "embedded-editor-container"})
              contentEl.after(editorContainer)




              let text = widget.text
              let lines = text.split("\n")
              let columnCount = 0

              let inCurrentColumn
              let currentColumn: any

              let linePosStart = widget.start

              for (let k = 0; k < lines.length; k++) {
                let line = lines[k]

                if (line.match(/^>\s*>\s*\[\!col\]\s*$/) || line.match(/^>\s*>\s*\[\!col\s*|\s*d+\s*\]\s*$/)) {
                  if (columnCount == i) {
                    // Текущая колонка начинается
                    inCurrentColumn = true
                  } else {
                    inCurrentColumn = false
                  }
                  columnCount++

                } else if (inCurrentColumn && line.match(/^>\s*>\s*/)) {

                  if (!currentColumn) {
                    currentColumn = {}
                    currentColumn.from = linePosStart
                    currentColumn.to = linePosStart + line.length
                    currentColumn.lines = [line]

                  } else {
                    currentColumn.to = linePosStart + line.length
                    currentColumn.lines.push(line)
                  }

                }




                linePosStart = linePosStart + line.length + 1

                
              }


              let columnContent = ""

              if (currentColumn) {
                columnContent = currentColumn.lines.map((l: string) => l.replace(/>\s*>\s?/, "")).join("\n")
              }

              let editorView = widget.editor.cm

              let file = plugin.app.vault.getAbstractFileByPath(ctx.sourcePath) as TFile


              editorContainer.setAttribute("data-editor-start", currentColumn.from)
              createColumnEditor(editorContainer, columnContent, editorView, file, currentColumn, "column", plugin)


            }










  
            
          }
        } else {
          columnCol.ondblclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
          }
        }

      }
    } else if (normalCallout) {

      el.onclick = (e) => {
        if (e.target instanceof HTMLElement && !e.target.closest("input[type='checkbox']")) {
          e.stopPropagation();
        }
      }

      let calloutEl = el.parentElement;
      if (calloutEl && calloutEl.classList.contains("cm-callout")) {
        normalCallout.ondblclick = (e) => {
          e.preventDefault()
          e.stopPropagation()



          const widget = calloutEl.cmTile?.widget ?? calloutEl.cmView?.widget

          if (widget) {
            if (normalCallout.classList.contains("is-editing")) return;
            if (widget.editor.containerEl.classList.contains("embedded-editor-container")) return
            
            let contentEl = normalCallout.find(":scope > .callout-content");
            let titleEl = normalCallout.find(":scope > .callout-title");
            
            let text = widget.text
            let lines = text.split("\n")

            let titleLine = lines[0]
            lines = lines.slice(1)

            if (contentEl.contains(e.target)) {

              normalCallout.classList.add("is-editing");
              normalCallout.classList.add("is-editing-content")

              let editorContainer = normalCallout.createEl("div", { cls: "embedded-editor-container" });
              contentEl.after(editorContainer);

              let contentText = lines.map((l) => l.replace(/>\s?/, "")).join("\n")
              
              
              let editorView = widget.editor.cm;
              let file = plugin.app.vault.getAbstractFileByPath(ctx.sourcePath);

              

              let calloutPos = {
                from: widget.start + titleLine.length + 1,
                to: widget.end
              }
              
              createColumnEditor(editorContainer, contentText, editorView, file, calloutPos, "callout", plugin)


            } else if (titleEl.contains(e.target)) {



              let titleMatch = titleLine.match(/(^>\s*\[\![^\]]+\])([\+\-])?(.*)/)


        

              console.log(titleMatch)

              if (titleMatch) {

                let titleText = titleMatch[3].trim()
                let symbol = titleMatch[2] || ""
                let prefix = titleMatch[1] + symbol

                console.log(prefix)

                normalCallout.classList.add("is-editing");
                normalCallout.classList.add("is-editing-title")
                let editorContainer = normalCallout.createEl("div", { cls: "embedded-editor-container" });
                titleEl.after(editorContainer)

                let titlePos = {
                  from: widget.start + prefix.length + 1,
                  to: widget.start + titleLine.length
                }

                let editorView = widget.editor.cm;
                let file = plugin.app.vault.getAbstractFileByPath(ctx.sourcePath);

                createColumnEditor(editorContainer, titleText, editorView, file, titlePos, "callout-title", plugin)

              }
            }
          }
        }
      }
    }
  })
}



