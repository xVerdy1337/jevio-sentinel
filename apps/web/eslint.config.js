import js from "@eslint/js"
import ts from "typescript-eslint"
export default ts.config({ignores:["src/api.d.ts","dist"]},js.configs.recommended,...ts.configs.recommended)
