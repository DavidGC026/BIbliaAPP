import { WordRibbon } from "../ribbon/WordRibbon";
import { ribbonTabs } from "./tabs/ribbonTabs";
import type { RibbonContext } from "./ribbonTypes";

/** Una única cinta. Entrar a una tabla propone sus opciones, pero el usuario
 * sigue pudiendo elegir Inicio para dar formato a una celda. */
export function Ribbon(context: RibbonContext) {
  const tabs = ribbonTabs
    .filter(tab => !tab.contextual || tab.matches(context.editor))
    .map(tab => ({ ...tab, render: () => tab.render(context) }));
  return <WordRibbon tabs={tabs}/>;
}
