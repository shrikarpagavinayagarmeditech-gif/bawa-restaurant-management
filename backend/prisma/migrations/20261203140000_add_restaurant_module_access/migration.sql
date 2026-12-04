CREATE TABLE `RestaurantModuleAccess` (
    `id` VARCHAR(191) NOT NULL,
    `restaurantId` VARCHAR(191) NOT NULL,
    `moduleId` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `reason` TEXT NULL,
    `expiresAt` DATETIME(3) NULL,
    `grantedByUserId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `RestaurantModuleAccess_restaurantId_moduleId_key` (`restaurantId`, `moduleId`),
    INDEX `RestaurantModuleAccess_moduleId_idx` (`moduleId`),
    INDEX `RestaurantModuleAccess_enabled_idx` (`enabled`),
    INDEX `RestaurantModuleAccess_expiresAt_idx` (`expiresAt`),

    PRIMARY KEY (`id`),

    CONSTRAINT `RestaurantModuleAccess_restaurantId_fkey`
        FOREIGN KEY (`restaurantId`) REFERENCES `restaurant` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT `RestaurantModuleAccess_moduleId_fkey`
        FOREIGN KEY (`moduleId`) REFERENCES `SaasModule` (`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT `RestaurantModuleAccess_grantedByUserId_fkey`
        FOREIGN KEY (`grantedByUserId`) REFERENCES `user` (`id`)
        ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
