
import prisma from "../../models/prisma.js";

/*
|--------------------------------------------------------------------------
| Error Handler
|--------------------------------------------------------------------------
*/

const sendError = (res, error, message = "Something went wrong") => {
    console.error("System Settings Error:", error);

    return res.status(500).json({
        success: false,
        message,
    });
};

/*
|--------------------------------------------------------------------------
| Validation
|--------------------------------------------------------------------------
*/

const validateSetting = (body) => {
    const errors = [];

    if (
        typeof body.settingKey !== "string" ||
        !/^[a-zA-Z0-9_.-]+$/.test(body.settingKey.trim())
    ) {
        errors.push("Valid setting key is required");
    }

    if (
        typeof body.settingGroup !== "string" ||
        !body.settingGroup.trim()
    ) {
        errors.push("Setting group is required");
    }

    if (
        !Object.prototype.hasOwnProperty.call(body, "settingValue") ||
        body.settingValue === undefined ||
        body.settingValue === null
    ) {
        errors.push("Setting value is required and cannot be null");
    }

    if (
        body.description !== undefined &&
        body.description !== null &&
        typeof body.description !== "string"
    ) {
        errors.push("Description must be a string");
    }

    return errors;
};

/*
|--------------------------------------------------------------------------
| GET ALL SYSTEM SETTINGS
| GET /
|--------------------------------------------------------------------------
*/

export const getSystemSettings = async (req, res) => {
    try {
        const { group, search } = req.query;

        const where = {};

        if (group && String(group).trim()) {
            where.settingGroup = String(group).trim();
        }

        if (search && String(search).trim()) {
            const keyword = String(search).trim();

            where.OR = [
                {
                    settingKey: {
                        contains: keyword,
                    },
                },
                {
                    settingGroup: {
                        contains: keyword,
                    },
                },
                {
                    description: {
                        contains: keyword,
                    },
                },
            ];
        }

        const settings = await prisma.systemSetting.findMany({
            where,
            orderBy: [
                { settingGroup: "asc" },
                { settingKey: "asc" },
            ],
        });

        return res.json({
            success: true,
            count: settings.length,
            data: settings,
        });

    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to fetch system settings"
        );
    }
};

/*
|--------------------------------------------------------------------------
| GET SETTING BY KEY
| GET /:key
|--------------------------------------------------------------------------
*/

export const getSystemSettingByKey = async (req, res) => {
    try {
        const setting = await prisma.systemSetting.findUnique({
            where: {
                settingKey: req.params.key,
            },
        });

        if (!setting) {
            return res.status(404).json({
                success: false,
                message: "System setting not found",
            });
        }

        return res.json({
            success: true,
            data: setting,
        });

    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to fetch system setting"
        );
    }
};

/*
|--------------------------------------------------------------------------
| CREATE OR UPDATE SYSTEM SETTING
| PUT /:key
|--------------------------------------------------------------------------
*/

export const saveSystemSetting = async (req, res) => {
    try {
        const settingKey = req.params.key;

        if (
            typeof settingKey !== "string" ||
            !/^[a-zA-Z0-9_.-]+$/.test(settingKey)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid setting key",
            });
        }

        const body = {
            ...req.body,
            settingKey,
        };

        const errors = validateSetting(body);

        if (errors.length) {
            return res.status(400).json({
                success: false,
                message: errors.join(", "),
            });
        }

        const data = {
            settingGroup: body.settingGroup.trim(),
            settingValue: body.settingValue,
        };

        if (body.description !== undefined) {
            data.description = body.description?.trim() || null;
        }

        const setting = await prisma.systemSetting.upsert({
            where: {
                settingKey,
            },
            create: {
                settingKey,
                ...data,
            },
            update: data,
        });

        return res.json({
            success: true,
            message: "System setting saved successfully",
            data: setting,
        });

    } catch (error) {
        return sendError(
            res,
            error,
            "Unable to save system setting"
        );
    }
};
