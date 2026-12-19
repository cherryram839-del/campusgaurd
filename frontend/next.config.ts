import type {NextConfig} from 'next';
const base = (process.env.CAMPUS_API_ORIGIN || (process.env.NODE_ENV==='development'?'http://127.0.0.1:8000':'')).replace(/\/$/,'')
if (base && !(process.env.NODE_ENV==='development' && base==='http://127.0.0.1:8000') && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base)) throw Error('Set CAMPUS_API_ORIGIN to the HTTPS API origin without a path.')
const config:NextConfig={async rewrites(){if(!base)return [];return [{source:'/api/:path*',destination:base+'/:path*'}]},async headers(){return [{source:'/api/:path*',headers:[{key:'Cache-Control',value:'private, no-store'}]}]}}
export default config
