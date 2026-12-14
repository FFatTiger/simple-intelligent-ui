import {expect,it,vi} from 'vitest'
import {renderToStaticMarkup as render} from 'react-dom/server'
import {InlineCardMessage,CardView} from '../src/react/index.js'
it('SSR never fetches click-gated media or invokes unsafe markdown',()=>{
 const renderMarkdown=vi.fn()
 const html=render(<InlineCardMessage imagePolicy="click" renderMarkdown={renderMarkdown} text={'<card>![one](https://img.test/a)\n<item title="A" thumb="https://img.test/b"/><callout>Two ![two](https://img.test/c)</callout></card>'}/>)
 expect(html).not.toMatch(/<img|src=|preload|https:/);expect(html.match(/Load image/g)).toHaveLength(3);expect(renderMarkdown).not.toHaveBeenCalled()
})
it('uses only declared valid initial values and disables replies separately',()=>{
 const html=render(<CardView card={{body:{elements:[{tag:'slider',label:'N',name:'n'},{tag:'markdown',content:'result {n+2}'},{tag:'button',text:'Send'}]}}} initialValues={{n:3,x:'unknown'}} disabledReason="  Offline  "/>)
 expect(html).toContain('result 5');expect(html).not.toContain('unknown');expect(html).toContain('Offline');expect(html).toMatch(/disabled="">Send/)
})
