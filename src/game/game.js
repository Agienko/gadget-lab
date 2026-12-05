import {Container} from "pixi.js";


export class Game extends Container {
    constructor(stage) {
        super();
        this.stage = stage;
        this.stage.addChild(this);

    }
}