"""A fixed list of well-known variants, checked on every load.

Each value was confirmed with the live Ensembl and ClinVar services on 30 December 2026. If one of
them changes, the load stops and a person has to look: either our code is wrong, or ClinVar changed
its answer and this list needs an update.
"""

from dataclasses import dataclass

from psycopg import sql

from loader.database import Connection


@dataclass(frozen=True, slots=True)
class ReferenceVariant:
    public_id: str
    gene: str
    rsid: int | None
    hgvs_c: str
    hgvs_p: str | None
    consequence: str
    # Kind of answer -> group. Only the group, because review status improves over time.
    clinvar: dict[str, str]
    tests: str


REFERENCE_VARIANTS = (
    ReferenceVariant(
        "11-5227002-T-A", "HBB", 334, "c.20A>T", "p.Glu7Val", "missense_variant",
        {"germline": "pathogenic"}, "reverse strand; one of several changes with this rsID",
    ),
    ReferenceVariant(
        "11-5227002-T-G", "HBB", 334, "c.20A>C", "p.Glu7Ala", "missense_variant",
        {"germline": "benign"}, "same rsID, different answer",
    ),
    ReferenceVariant(
        "11-5226943-C-A", "HBB", 33950507, "c.79G>T", "p.Glu27Ter", "stop_gained",
        {"germline": "pathogenic"}, "early stop",
    ),
    ReferenceVariant(
        "11-5226721-G-A", "HBB", 193922551, "c.171C>T", "p.Gly57=", "synonymous_variant",
        {"germline": "benign"}, "no protein change",
    ),
    ReferenceVariant(
        "11-5226931-T-G", "HBB", 35684407, "c.91A>C", "p.Arg31=", "synonymous_variant",
        {"germline": "pathogenic"}, "no protein change, yet likely pathogenic",
    ),
    ReferenceVariant(
        "11-5226929-C-T", "HBB", 33971440, "c.92+1G>A", None, "splice_donor_variant",
        {"germline": "pathogenic"}, "splice site",
    ),
    ReferenceVariant(
        "11-5226820-C-T", "HBB", 35004220, "c.93-21G>A", None, "intron_variant",
        {"germline": "pathogenic"}, "deep in an intron, yet pathogenic",
    ),
    ReferenceVariant(
        "11-5227099-T-C", "HBB", 33931746, "c.-78A>G", None, "upstream_gene_variant",
        {"germline": "pathogenic"}, "before the gene starts",
    ),
    ReferenceVariant(
        "17-7675088-C-T", "TP53", 28934578, "c.524G>A", "p.Arg175His", "missense_variant",
        {"germline": "pathogenic", "somatic_impact": "other", "oncogenicity": "other"},
        "reviewed by an expert panel",
    ),
    ReferenceVariant(
        "7-117559590-ATCT-A", "CFTR", 113993960, "c.1521_1523del", "p.Phe508del",
        "inframe_deletion", {"germline": "pathogenic"},
        "deletion; forward strand; ClinVar names an older transcript version",
    ),
    ReferenceVariant(
        "17-43057062-T-TG", "BRCA1", 80357906, "c.5266dup", "p.Gln1756fs", "frameshift_variant",
        {"germline": "pathogenic"}, "duplication that shifts the reading frame",
    ),
    ReferenceVariant(
        "7-140753336-A-T", "BRAF", 113488022, "c.1799T>A", "p.Val600Glu", "missense_variant",
        {"germline": "conflicting", "somatic_impact": "other", "oncogenicity": "other"},
        "germline, somatic and oncogenicity answers stay apart",
    ),
    ReferenceVariant(
        "7-55191822-T-G", "EGFR", 121434568, "c.2573T>G", "p.Leu858Arg", "missense_variant",
        {"germline": "other", "somatic_impact": "other", "oncogenicity": "other"},
        "drug response",
    ),
)  # fmt: skip


def check(connection: Connection, schema: str = "public") -> list[str]:
    """Compare the list with the database and describe every difference."""
    problems = []
    for expected in REFERENCE_VARIANTS:
        with connection.cursor() as cursor:
            cursor.execute(sql.SQL("SET search_path = {}, public").format(sql.Identifier(schema)))
            row = cursor.execute(
                "SELECT rsid, hgvs_c, hgvs_p, consequence, recalculation_agrees,"
                " (SELECT jsonb_object_agg(clinvar_record.kind, classification_group)"
                "  FROM clinvar_record WHERE variant_id = variant.id)"
                " FROM variant JOIN variant_consequence ON variant_id = variant.id"
                " JOIN transcript ON transcript.id = transcript_id"
                " JOIN gene ON gene.id = gene_id"
                " WHERE public_id = %s AND symbol = %s AND mane_status = 'select'",
                [expected.public_id, expected.gene],
            ).fetchone()
            cursor.execute("RESET search_path")
        wanted = (
            *(expected.rsid, expected.hgvs_c, expected.hgvs_p, expected.consequence),
            # There is no protein change to recalculate outside the coding letters.
            *(True if expected.hgvs_p else None, expected.clinvar),
        )
        if row != wanted:
            problems.append(f"{expected.public_id}: expected {wanted}, found {row}")
    return problems
