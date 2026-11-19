'use strict';
require('node:dns').setDefaultResultOrder('ipv4first');
const path=require('node:path');
const {buildApp}=require('./app');const {createFileRepo}=require('./repo');
const repo=createFileRepo(process.env.DATA_DIR||path.join(__dirname,'..','data'));
const app=buildApp({repo,clientDir:path.resolve(__dirname,'..','..'),logger:{level:'info'}});
app.listen({port:+process.env.PORT||3100,host:process.env.HOST||'127.0.0.1'}).catch(e=>{console.error(e);process.exit(1)});
