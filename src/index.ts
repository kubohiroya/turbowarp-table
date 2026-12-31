import {extensionConfig} from './config.js';
import {standalone} from './standalone.js';

if (extensionConfig.unsandboxed && !Scratch.extensions.unsandboxed) {
  throw new Error(`${extensionConfig.name} must run unsandboxed.`);
}

Scratch.extensions.register(standalone(Scratch));
