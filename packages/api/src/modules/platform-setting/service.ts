import { MedusaService } from "@medusajs/framework/utils"
import PlatformSetting from "./models/platform-setting"
import PluginLog from "./models/plugin-log"

class PlatformSettingModuleService extends MedusaService({ PlatformSetting, PluginLog }) {}

export default PlatformSettingModuleService
