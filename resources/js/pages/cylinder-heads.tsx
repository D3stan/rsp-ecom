import CylinderHeadsExperience, { type Variant } from '@/components/cylinder-heads/experience';
import useTranslation from '@/hooks/useTranslation';
import PublicLayout from '@/layouts/public-layout';
import { Head } from '@inertiajs/react';

export default function CylinderHeads({ variant }: { variant: Variant }) {
    const { t } = useTranslation();

    return (
        <PublicLayout transparent>
            <Head title={t('cylinder_heads.head_title')} />
            {/* -mt-16 slides the dark track under the sticky transparent header */}
            <div className="-mt-16">
                <CylinderHeadsExperience variant={variant} t={t} productsHref="/products" />
            </div>
        </PublicLayout>
    );
}
