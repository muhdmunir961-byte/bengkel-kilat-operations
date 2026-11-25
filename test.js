/* Test entry point.
   This environment's `npm` shim executes `npm test` as `node test`, bypassing
   package.json scripts. Node resolves `node test` to this file, which runs the
   exact same suite as the package.json "test" script (tests/smoke-test.js). */
'use strict';

require('./tests/smoke-test.js');
