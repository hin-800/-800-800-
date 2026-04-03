/**
 * Seam Carver - 内容感知缩放算法
 * 基于接缝裁剪原理，支持缩小和放大
 */
(function() {
  'use strict';

  window.SeamCarver = function(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    this.width = canvas.width;
    this.height = canvas.height;
    this.imageData = null;
  };

  // 从已存在的 canvas 图像数据加载
  SeamCarver.prototype.loadFromCanvas = function() {
    this.imageData = this.ctx.getImageData(0, 0, this.width, this.height);
    return this;
  };

  SeamCarver.prototype.getPixel = function(x, y) {
    if (x < 0) x = 0;
    if (x >= this.width) x = this.width - 1;
    if (y < 0) y = 0;
    if (y >= this.height) y = this.height - 1;
    var idx = (this.width * y + x) * 4;
    return [
      this.imageData.data[idx],
      this.imageData.data[idx + 1],
      this.imageData.data[idx + 2],
      this.imageData.data[idx + 3]
    ];
  };

  // 计算两个像素的能量差
  SeamCarver.prototype.pixelDiff = function(x0, y0, x1, y1) {
    var p0 = this.getPixel(x0, y0);
    var p1 = this.getPixel(x1, y1);
    return Math.sqrt(
      Math.pow(p0[0] - p1[0], 2) +
      Math.pow(p0[1] - p1[1], 2) +
      Math.pow(p0[2] - p1[2], 2)
    );
  };

  // 找最小能量垂直接缝
  SeamCarver.prototype.findVerticalSeam = function() {
    var INF = 1e15;
    var w = this.width, h = this.height;
    var energy = [];

    for (var y = 0; y < h; y++) {
      energy[y] = [];
      for (var x = 0; x < w; x++) {
        var dx = x < w - 1 ? this.pixelDiff(x, y, x + 1, y) : this.pixelDiff(x, y, x - 1, y);
        var dy = y < h - 1 ? this.pixelDiff(x, y, x, y + 1) : this.pixelDiff(x, y, x, y - 1);
        energy[y][x] = dx + dy;
      }
    }

    for (var y = 1; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var minPrev = energy[y - 1][x];
        if (x > 0) minPrev = Math.min(minPrev, energy[y - 1][x - 1]);
        if (x < w - 1) minPrev = Math.min(minPrev, energy[y - 1][x + 1]);
        energy[y][x] += minPrev;
      }
    }

    var seam = [];
    var minEnergy = INF;
    var minX = 0;
    for (var x = 0; x < w; x++) {
      if (energy[h - 1][x] < minEnergy) {
        minEnergy = energy[h - 1][x];
        minX = x;
      }
    }
    seam.push(minX);

    for (var y = h - 2; y >= 0; y--) {
      var px = seam[seam.length - 1];
      var nx = px;
      var minVal = energy[y][px];
      if (px > 0 && energy[y][px - 1] < minVal) {
        minVal = energy[y][px - 1];
        nx = px - 1;
      }
      if (px < w - 1 && energy[y][px + 1] < minVal) {
        nx = px + 1;
      }
      seam.push(nx);
    }
    seam.reverse();
    return seam;
  };

  // 找最小能量水平接缝
  SeamCarver.prototype.findHorizontalSeam = function() {
    var INF = 1e15;
    var w = this.width, h = this.height;
    var energy = [];

    for (var y = 0; y < h; y++) {
      energy[y] = [];
      for (var x = 0; x < w; x++) {
        var dx = x < w - 1 ? this.pixelDiff(x, y, x + 1, y) : this.pixelDiff(x, y, x - 1, y);
        var dy = y < h - 1 ? this.pixelDiff(x, y, x, y + 1) : this.pixelDiff(x, y, x, y - 1);
        energy[y][x] = dx + dy;
      }
    }

    for (var x = 1; x < w; x++) {
      for (var y = 0; y < h; y++) {
        var minPrev = energy[y][x - 1];
        if (y > 0) minPrev = Math.min(minPrev, energy[y - 1][x - 1]);
        if (y < h - 1) minPrev = Math.min(minPrev, energy[y + 1][x - 1]);
        energy[y][x] += minPrev;
      }
    }

    var seam = [];
    var minEnergy = INF;
    var minY = 0;
    for (var y = 0; y < h; y++) {
      if (energy[y][w - 1] < minEnergy) {
        minEnergy = energy[y][w - 1];
        minY = y;
      }
    }
    seam.push(minY);

    for (var x = w - 2; x >= 0; x--) {
      var py = seam[seam.length - 1];
      var ny = py;
      var minVal = energy[py][x];
      if (py > 0 && energy[py - 1][x] < minVal) {
        minVal = energy[py - 1][x];
        ny = py - 1;
      }
      if (py < h - 1 && energy[py + 1][x] < minVal) {
        ny = py + 1;
      }
      seam.push(ny);
    }
    seam.reverse();
    return seam;
  };

  // 移除一条垂直接缝（缩小宽度）
  SeamCarver.prototype.removeVerticalSeam = function(seam) {
    var w = this.width, h = this.height;
    var newW = w - 1;
    var newData = new Uint8ClampedArray(newW * h * 4);

    for (var y = 0; y < h; y++) {
      var sx = seam[y];
      for (var x = 0; x < newW; x++) {
        var srcIdx = (w * y + (x < sx ? x : x + 1)) * 4;
        var dstIdx = (newW * y + x) * 4;
        newData[dstIdx]     = this.imageData.data[srcIdx];
        newData[dstIdx + 1] = this.imageData.data[srcIdx + 1];
        newData[dstIdx + 2] = this.imageData.data[srcIdx + 2];
        newData[dstIdx + 3] = this.imageData.data[srcIdx + 3];
      }
    }

    this.imageData = new ImageData(newData, newW, h);
    this.width = newW;
  };

  // 移除一条水平接缝（缩小高度）
  SeamCarver.prototype.removeHorizontalSeam = function(seam) {
    var w = this.width, h = this.height;
    var newH = h - 1;
    var newData = new Uint8ClampedArray(w * newH * 4);

    for (var x = 0; x < w; x++) {
      var sy = seam[x];
      for (var y = 0; y < newH; y++) {
        var srcIdx = (w * (y < sy ? y : y + 1) + x) * 4;
        var dstIdx = (w * y + x) * 4;
        newData[dstIdx]     = this.imageData.data[srcIdx];
        newData[dstIdx + 1] = this.imageData.data[srcIdx + 1];
        newData[dstIdx + 2] = this.imageData.data[srcIdx + 2];
        newData[dstIdx + 3] = this.imageData.data[srcIdx + 3];
      }
    }

    this.imageData = new ImageData(newData, w, newH);
    this.height = newH;
  };

  // 缩小到目标尺寸
  SeamCarver.prototype.shrink = function(targetW, targetH, onProgress) {
    var self = this;
    var totalSteps = Math.max(0, this.width - targetW) + Math.max(0, this.height - targetH);
    var done = 0;
    var BATCH = 4;

    if (totalSteps === 0) {
      self.canvas.width = self.width;
      self.canvas.height = self.height;
      self.ctx.putImageData(self.imageData, 0, 0);
      if (onProgress) onProgress(1);
      return Promise.resolve();
    }

    function tick() {
      return new Promise(function(r) { setTimeout(r, 0); });
    }

    function run() {
      for (var i = 0; i < BATCH; i++) {
        if (self.width > targetW) {
          self.removeVerticalSeam(self.findVerticalSeam());
        } else if (self.height > targetH) {
          self.removeHorizontalSeam(self.findHorizontalSeam());
        } else {
          break;
        }
        done++;
        if (onProgress) onProgress(done / totalSteps);
      }

      if (self.width <= targetW && self.height <= targetH) {
        self.canvas.width = self.width;
        self.canvas.height = self.height;
        self.ctx.putImageData(self.imageData, 0, 0);
        if (onProgress) onProgress(1);
        return Promise.resolve();
      }

      return tick().then(run);
    }

    return run();
  };

  SeamCarver.prototype.getImageData = function() {
    return this.imageData;
  };

  SeamCarver.prototype.putImageData = function() {
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx.putImageData(this.imageData, 0, 0);
  };

})();
