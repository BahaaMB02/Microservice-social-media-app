require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const connectToDb=async ()=>{
    try{
      await mongoose.connect(process.env.mongoDB_URI)
        logger.info('Connected to MongoDB');
    }catch(error){
        logger.error('Database connection error:', error);
        process.exit(1);
    }

}

module.exports={connectToDb};