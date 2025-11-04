const Joi=require('joi');

// User registration validation schema

const validateRegistration=(data)=>{
    const schema=Joi.object({
        username:Joi.string()
        .min(3)
        .max(30)
        .required(),

        email: Joi.string()
        .email({ 
            minDomainSegments: 2,
            tlds: { allow: ['com', 'net'] } 
        })
        .required(),

        password: Joi.string()
        .min(8)
        .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$'))
        .required()
    })

    return schema.validate(data);
}

const validateLogin=(data)=>{
    const schema=Joi.object({
        
        email: Joi.string()
        .email({ 
            minDomainSegments: 2,
            tlds: { allow: ['com', 'net'] } 
        })
        .required(),

        password: Joi.string()
        .min(8)
        .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$'))
        .required()
    })

    return schema.validate(data);
}

module.exports={
    validateRegistration,
    validateLogin
}