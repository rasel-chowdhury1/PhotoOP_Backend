'use strict';
// Drop-in replacement for buffer-equal-constant-time@1.0.1.
// The original reads `require('buffer').SlowBuffer.prototype` at load time, and SlowBuffer
// was removed in Node 25, so it crashes on import. Same API, SlowBuffer made optional.
var Buffer = require('buffer').Buffer;
var SlowBuffer = require('buffer').SlowBuffer;

module.exports = bufferEq;

function bufferEq(a, b) {
  // shortcutting on type is necessary for correctness
  if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) {
    return false;
  }
  // buffer lengths are not secret, so this shortcut leaks nothing about the contents
  if (a.length !== b.length) {
    return false;
  }
  var c = 0;
  for (var i = 0; i < a.length; i++) {
    c |= a[i] ^ b[i];
  }
  return c === 0;
}

var origBufEqual = Buffer.prototype.equal;
var origSlowBufEqual = SlowBuffer ? SlowBuffer.prototype.equal : undefined;

bufferEq.install = function () {
  var equal = function equal(that) {
    return bufferEq(this, that);
  };
  Buffer.prototype.equal = equal;
  if (SlowBuffer) SlowBuffer.prototype.equal = equal;
};

bufferEq.restore = function () {
  Buffer.prototype.equal = origBufEqual;
  if (SlowBuffer) SlowBuffer.prototype.equal = origSlowBufEqual;
};
