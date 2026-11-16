
import { around, dedupe } from "monkey-around";
import { EmbedMarkdownComponent } from "@obsidian-typings/obsidian-public-latest";
import { TFile } from "obsidian";
import MdPlus from "./main";
import { createColumnEditor } from "./utils/editor";




interface EmbedMarkdownComponentExtended extends EmbedMarkdownComponent {
    containerEl: HTMLElement,
	file: TFile,
    text: string,
    rawFrontmatter: string
}


export const patchEmbed = (plugin: MdPlus) => {

    plugin.uninstallEmbedPatch = around(plugin.app.embedRegistry.embedByExtension, {
        md(old) {
            return dedupe("mdp-patch-embed-around-key", old, (...args) => {

                let view = old && old.apply(this, args) as EmbedMarkdownComponentExtended
                let embedContainer = view.containerEl

                if (embedContainer.classList.contains("internal-embed") && embedContainer.classList.contains("markdown-embed") && embedContainer.classList.contains("inline-embed")) {

                    embedContainer.onclick = (e) => {
                        e.preventDefault()
                        e.stopPropagation()
                    }
    
                    embedContainer.ondblclick = (e) => {
                        e.preventDefault()
                        e.stopPropagation()

                        let text = view.text
                        let rawFrontmatter = view.rawFrontmatter

                        if (rawFrontmatter) {
                            let fmText = "---\n" + rawFrontmatter + "---\n\n"
                            text = text.replace(fmText, "")
                        }

    
                        if (!embedContainer.classList.contains("is-editing")) {
                            embedContainer.classList.add("is-editing")
                            let editorContainer = embedContainer.createEl("div", {cls: "embedded-editor-container"})
                            createColumnEditor(editorContainer, text, null, view.file, null, "embed", plugin)
                        }
                    }
                }
                return view
            })
        }
    })
}
