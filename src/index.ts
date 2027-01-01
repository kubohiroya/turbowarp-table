import {requireUnsandboxed} from '@kubohiroya/turbowarp-runtime-adapter/extension';
import {standalone} from './standalone.js';
import {extensionConfig} from './config.js';

requireUnsandboxed(Scratch, extensionConfig);
Scratch.extensions.register(standalone(Scratch));
