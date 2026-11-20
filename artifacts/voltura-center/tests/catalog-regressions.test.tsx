import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { listProducts, type Product, type ProductInput } from '@workspace/api-client-react';
import { LangProvider } from '../src/lib/i18n';
import { getProductUpdates } from '../src/lib/product-updates';
import StorePage from '../src/pages/store';

vi.mock('@workspace/api-client-react',()=>({
  listProducts:vi.fn(),
  getListProductsQueryKey:(params:unknown)=>['/api/products',params],
  useListCategories:()=>({data:[]}),
}));
vi.mock('../src/components/shell',()=>({
  Shell:({children}:{children:ReactNode})=><main>{children}</main>,
  PageTitle:({title}:{title:string})=><h1>{title}</h1>,
}));
vi.mock('../src/components/product-card',()=>({
  ProductGrid:({items}:{items:Product[]})=><div>{items.map(p=><div key={p.id} data-testid="test-product">{p.id}</div>)}</div>,
}));
vi.mock('../src/components/filter-drawer',()=>({
  FilterDrawer:()=>null,activeCount:()=>0,emptyFilters:{},
  toParams:(filters:{brandIds?:string[]},params:object)=>filters.brandIds?.length?{...params,brandIds:filters.brandIds}:params,
}));
vi.mock('../src/lib/util',()=>({
  btnDark:'',inputCls:'',useSeo:()=>{},useDebounced:(value:unknown)=>value,
}));

describe('catalog regression fixes',()=>{
  it('does not resend stale stock or pricing during unrelated admin edits',()=>{
    const next:ProductInput={nameArabic:'اختبار',nameEnglish:'Changed',descriptionArabic:'',descriptionEnglish:'',
      slug:'test-product',sku:'TEST',price:10,stock:5,tags:[]};
    const original={...next,nameEnglish:'Original'} as unknown as Product;
    expect(getProductUpdates(original,next)).toEqual({nameEnglish:'Changed'});
    expect(getProductUpdates(original,{...next,nameEnglish:'Original',price:12,stock:2})).toEqual({price:12,stock:2});
  });

  it('loads all 130 products using bounded offset-based pages',async()=>{
    vi.mocked(listProducts).mockImplementation(async params=>{
      const offset=params?.offset??0;
      const limit=params?.limit??12;
      return {
        items:Array.from({length:Math.min(limit,130-offset)},(_,i)=>({id:String(offset+i+1)} as Product)),
        total:130,
      };
    });
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
    render(<QueryClientProvider client={client}><LangProvider><StorePage/></LangProvider></QueryClientProvider>);
    await waitFor(()=>expect(screen.getAllByTestId('test-product')).toHaveLength(12));
    for(let loaded=24;loaded<=132;loaded+=12) {
      fireEvent.click(screen.getByTestId('button-load-more'));
      await waitFor(()=>expect(screen.getAllByTestId('test-product')).toHaveLength(Math.min(loaded,130)));
    }
    expect(screen.queryByTestId('button-load-more')).toBeNull();
    expect(vi.mocked(listProducts).mock.calls.every(([params])=>params?.limit===12)).toBe(true);
    const calls=vi.mocked(listProducts).mock.calls;
    expect(calls[calls.length-1]?.[0]?.offset).toBe(120);
    client.clear();
  },10000);
  it('opens the store filtered by brand from a ?brand= link',async()=>{
    vi.mocked(listProducts).mockResolvedValue({items:[],total:0});
    window.history.replaceState(null,'','/store?brand=7');
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
    render(<QueryClientProvider client={client}><LangProvider><StorePage/></LangProvider></QueryClientProvider>);
    await waitFor(()=>expect(vi.mocked(listProducts)).toHaveBeenCalled());
    expect(vi.mocked(listProducts).mock.calls[0]?.[0]?.brandIds).toEqual(['7']);
    window.history.replaceState(null,'','/');
    client.clear();
  });
});
