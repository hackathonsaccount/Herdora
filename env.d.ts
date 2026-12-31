interface PreparedQuery {
 bind(...params: any[]): PreparedQuery
 first<T=Record<string,any>>(): Promise<T|null>
 all<T=Record<string,any>>(): Promise<{results:T[]}>
 run(): Promise<{meta:{changes:number}}>
}
interface FarmStore {
 prepare(text:string):PreparedQuery
 batch(stmts:PreparedQuery[]):Promise<{meta:{changes:number}}[]>
}
interface HerdoraEnv {
 MAPBOX_ACCESS_TOKEN?:string
 AUTH?:{create:(uid:string,pass:string)=>Promise<string>,verify:(uid:string,identity:string,pass:string)=>Promise<boolean>,reset:(identity:string,pass:string)=>Promise<void>}
 AI_MONTHLY_LIMIT?:string
 MAP_MONTHLY_LIMIT?:string

 DB:FarmStore
 BUCKET:{get(name:string):Promise<{body:BodyInit}|null>,put(name:string,body:any):Promise<unknown>,delete(name:string):Promise<unknown>}
 DEBUG_TEST?:boolean
 HERDORA_ADMIN_ID?:string
 ONE_PROVIDER?:string
 FREEAI_API_KEY?:string
 FREEAI_BASE_URL?:string
 FREEAI_MODEL?:string
 DEEPSEEK_API_KEY?:string
 DEEPSEEK_MODEL?:string
 OPENAI_API_KEY?:string
 HERDORA_STRIPE_MODE?:string
 STRIPE_SECRET_KEY?:string
 STRIPE_WEBHOOK_SECRET?:string
 STUN_URL?:string
 TURN_URL?:string
 TURN_USERNAME?:string
 TURN_CREDENTIAL?:string
}
