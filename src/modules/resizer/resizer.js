import {Graphics, Sprite, Texture} from "pixi.js";

export class Resizer {
    constructor(app) {
        this.app = app;

        this.width = 0;
        this.height = 0;

        this.isPortrait = undefined;

        // this.helper = new Graphics().rect(0,0,1,1).fill({color: "#ffffff", alpha: 0.5})
        // this.app.stage.addChild(this.helper);

        const viewport = window.visualViewport ?? window;
        viewport.addEventListener('resize',  () => this.update());

        this.update();

    }
    update(){
        const isPortrait = innerHeight >= innerWidth;
        if(this.isPortrait !== isPortrait){
            this.isPortrait = isPortrait
            this.updateOrientation()
        }

       this.onScale()
    }
    updateOrientation(){
        [this.width, this.height] = this.isPortrait ? [768, 1024] : [1024, 768];
        // this.helper.width = this.width
        // this.helper.height = this.height
    }
    onScale() {
        const scale = Math.min(innerWidth / this.width, innerHeight / this.height);
        this.app.stage.position.set((innerWidth - this.width * scale) / 2, (innerHeight - this.height * scale) / 2);
        this.app.stage.scale.set(scale);
        this.app.renderer.resize(innerWidth, innerHeight, window.devicePixelRatio || 1);



    }
}
