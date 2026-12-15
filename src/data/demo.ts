import type { Category, Product, Settings } from "../types";
export const demoCategories: Category[] = [
 {id:"c1",name:"Bolsas",slug:"bolsas",sort_order:1},{id:"c2",name:"Bolsas de praia",slug:"bolsas-de-praia",sort_order:2},
 {id:"c3",name:"Carteiras",slug:"carteiras",sort_order:3},{id:"c4",name:"Cintos",slug:"cintos",sort_order:4},{id:"c5",name:"Acessórios",slug:"acessorios",sort_order:5}
];
const photo = (id:string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;
export const demoProducts: Product[] = [
 {id:"p1",name:"Bolsa estruturada clássica",slug:"bolsa-estruturada-classica",description:"Modelo elegante para acompanhar sua rotina, com acabamento sofisticado e ótimo espaço interno.",price:189.9,compare_at_price:219.9,image_url:photo("photo-1584917865442-de89df76afd3"),category_id:"c1",variants:["Preto","Caramelo","Off-white"],stock:8,featured:true,active:true},
 {id:"p2",name:"Bolsa tiracolo minimalista",slug:"bolsa-tiracolo-minimalista",description:"Prática e versátil para compor looks do dia a dia.",price:149.9,image_url:photo("photo-1590874103328-eac38a683ce7"),category_id:"c1",variants:["Preto","Bege"],stock:5,featured:true,active:true},
 {id:"p3",name:"Bolsa de praia natural",slug:"bolsa-de-praia-natural",description:"Leve e espaçosa, ideal para dias de sol e passeios.",price:119.9,image_url:photo("photo-1544816155-12df9643f363"),category_id:"c2",variants:["Natural"],stock:12,featured:true,active:true},
 {id:"p4",name:"Carteira compacta",slug:"carteira-compacta",description:"Compacta, funcional e fácil de levar na
