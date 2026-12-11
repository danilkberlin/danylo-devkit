// CodeMirror measures text, which jsdom doesn't implement: everything is at 0,0.
Range.prototype.getClientRects = () => document.createElement("div").getClientRects();
Range.prototype.getBoundingClientRect = () => new DOMRect();
