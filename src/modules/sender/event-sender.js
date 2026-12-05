export class Sender extends Map {
    send(event, payload){
        if(!this.has(event)) return
        this.get(event).forEach(callback => callback(payload))
    }
    on(event, callback){
        if(!this.has(event)) this.set(event, new Set())
        if(callback instanceof Function) this.get(event).add(callback)
    }
    off(event, callback){
        if(!this.has(event)) return
        this.get(event).delete(callback)
    }
}
