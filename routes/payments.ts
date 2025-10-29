import { Router } from 'express';
import { WebpayPlus } from 'transbank-sdk';
import { commit, create } from '../controllers/payments';
import { isProduction } from '../utils/helpers';
import 'dotenv/config';



const router = Router();

router.use((req, res, next) => {
  isProduction() ? WebpayPlus.configureForProduction(process.env.WEBPAY_API_KEY_ID!, process.env.WEBPAY_API_KEY_SECRET!) : WebpayPlus.configureForTesting()
  next();
})

// router.get('/create', create);
router.get('/commit', commit);

export default router;