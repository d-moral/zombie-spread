import { Router } from "express";
import {
  getSectores,
  getSector,
  createSector,
  updateSector,
  deleteSector,
} from "../controllers/sectores.js";

const router = Router();

router.get("/", getSectores);
router.get("/:id", getSector);
router.post("/", createSector);
router.put("/:id", updateSector);
router.delete("/:id", deleteSector);

export default router;
