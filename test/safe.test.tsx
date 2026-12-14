import { it,expect,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { cardPlainText,parseReply,type Card } from '../src/index.js'
import { CardView } from '../src/react/index.js'
const card:Card={body:{elements:[{tag:'input',name:'note'},{tag:'markdown',content:'**Result {note}** [safe](https://example.org)'}]}}
it('keeps dynamic data out of syntax and render callbacks',()=>{
 const renderMarkdown=vi.fn(),values={note:'![test](https://other.test) <badge>x</badge> **'}
 const html=renderToStaticMarkup(<CardView renderMarkdown={renderMarkdown} record={{status:'open',card,values}}/>)
 expect(renderMarkdown).not.toHaveBeenCalled();expect(html).toContain('<strong>![test]');expect(html).not.toContain('<img');expect(html).toContain('<a href=')
 expect(cardPlainText(card,{mode:'current',values,hiddenExtraFieldKeys:['note']})).not.toContain('other.test')
})
it('disables evaluation with secrets, skeletons or explicit policy',()=>{
 const calc:Card={body:{elements:[{tag:'calc',name:'x',value:'1+2'},{tag:'markdown',content:'value {x}'}]}}
 for(const props of [{formulas:false},{skeleton:true}])expect(renderToStaticMarkup(<CardView card={calc} {...props}/>)).toContain('value {x}')
 calc.body.elements.push({tag:'input',name:'secret',input_type:'password'})
 expect(cardPlainText(calc)).toContain('value {x}')
})
it('allows an inline badge and one trailing action',()=>{
 const s=parseReply('<card><callout>Try <badge tone="success">OK</badge> <badge text="X"/><button>Go</button></callout></card>').segments[0]
 if(s.type!=='card')throw Error();expect(s.interactionBroken).toBe(false);expect(cardPlainText(s.card)).toContain('Try [OK] [X] Go')
})
