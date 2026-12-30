"""create tables

Revision: 4221de7db3d4
Follows:
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "4221de7db3d4"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Lets the search indexes find partial and misspelled text.
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    op.create_table(
        "condition",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("medgen_id", sa.Text(), nullable=True),
        sa.Column("mondo_id", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_condition")),
    )
    op.create_index(
        "uq_condition_name_medgen_id",
        "condition",
        ["name", "medgen_id"],
        unique=True,
        postgresql_nulls_not_distinct=True,
    )
    op.create_table(
        "data_release",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column(
            "source",
            sa.Enum(
                "hgnc",
                "mane",
                "uniprot",
                "alphafold",
                "clinvar",
                name="source",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("version", sa.Text(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "loading",
                "current",
                "retired",
                "failed",
                name="status",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("file_url", sa.Text(), nullable=False),
        sa.Column("checksum", sa.Text(), nullable=True),
        sa.Column("released_on", sa.Date(), nullable=True),
        sa.Column("loaded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("row_count", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_data_release")),
        sa.UniqueConstraint("source", "version", name=op.f("uq_data_release_source_version")),
    )
    op.create_index(
        "uq_data_release_one_current_per_source",
        "data_release",
        ["source"],
        unique=True,
        postgresql_where="status = 'current'",
    )
    op.create_table(
        "gene",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("hgnc_id", sa.Text(), nullable=False),
        sa.Column("symbol", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("locus_group", sa.Text(), nullable=False),
        sa.Column("cytogenetic_location", sa.Text(), nullable=True),
        sa.Column("ensembl_id", sa.Text(), nullable=True),
        sa.Column("ncbi_id", sa.Integer(), nullable=True),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["release_id"], ["data_release.id"], name=op.f("fk_gene_release_id_data_release")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_gene")),
        sa.UniqueConstraint("hgnc_id", name=op.f("uq_gene_hgnc_id")),
        sa.UniqueConstraint("ncbi_id", name=op.f("uq_gene_ncbi_id")),
    )
    op.create_index(op.f("ix_gene_ensembl_id"), "gene", ["ensembl_id"], unique=False)
    op.create_index(
        "ix_gene_name_trigram",
        "gene",
        ["name"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops"},
    )
    op.create_index(
        "ix_gene_symbol_trigram",
        "gene",
        ["symbol"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"symbol": "gin_trgm_ops"},
    )
    op.create_index(
        "uq_gene_symbol_upper", "gene", [sa.literal_column("upper(symbol)")], unique=True
    )
    op.create_table(
        "protein",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("accession", sa.Text(), nullable=False),
        sa.Column("entry_name", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("function_text", sa.Text(), nullable=True),
        sa.Column("sequence", sa.Text(), nullable=False),
        sa.Column(
            "length", sa.Integer(), sa.Computed("length(sequence)", persisted=True), nullable=False
        ),
        sa.Column("mass_da", sa.Integer(), nullable=False),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["release_id"], ["data_release.id"], name=op.f("fk_protein_release_id_data_release")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_protein")),
        sa.UniqueConstraint("accession", name=op.f("uq_protein_accession")),
    )
    op.create_index(
        "ix_protein_name_trigram",
        "protein",
        ["name"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops"},
    )
    op.create_table(
        "variant",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column(
            "public_id",
            sa.Text(),
            sa.Computed(
                "\nchromosome || '-' || position::text || '-' ||\nCASE WHEN length(ref) + length(alt) <= 60 THEN ref || '-' || alt ELSE md5(ref || '-' || alt) END\n",
                persisted=True,
            ),
            nullable=False,
        ),
        sa.Column(
            "chromosome",
            sa.Enum(
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "10",
                "11",
                "12",
                "13",
                "14",
                "15",
                "16",
                "17",
                "18",
                "19",
                "20",
                "21",
                "22",
                "X",
                "Y",
                "MT",
                name="chromosome",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("ref", sa.Text(), nullable=False),
        sa.Column("alt", sa.Text(), nullable=False),
        sa.Column(
            "kind",
            sa.Enum(
                "single_nucleotide",
                "deletion",
                "insertion",
                "duplication",
                "indel",
                "microsatellite",
                "inversion",
                "other",
                name="kind",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("rsid", sa.BigInteger(), nullable=True),
        sa.Column("clinvar_id", sa.Integer(), nullable=True),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "ref ~ '^[ACGT]+$' AND alt ~ '^[ACGT]+$'", name=op.f("ck_variant_alleles_are_dna")
        ),
        sa.CheckConstraint("position >= 1", name=op.f("ck_variant_position_from_one")),
        sa.CheckConstraint("ref <> alt", name=op.f("ck_variant_alleles_differ")),
        sa.ForeignKeyConstraint(
            ["release_id"], ["data_release.id"], name=op.f("fk_variant_release_id_data_release")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_variant")),
        sa.UniqueConstraint("public_id", name=op.f("uq_variant_public_id")),
    )
    op.create_index(
        "ix_variant_clinvar_id",
        "variant",
        ["clinvar_id"],
        unique=False,
        postgresql_where="clinvar_id IS NOT NULL",
    )
    op.create_index(
        "ix_variant_rsid", "variant", ["rsid"], unique=False, postgresql_where="rsid IS NOT NULL"
    )
    op.create_table(
        "clinvar_record",
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column(
            "kind",
            sa.Enum(
                "germline",
                "somatic_impact",
                "oncogenicity",
                name="kind",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("classification", sa.Text(), nullable=False),
        sa.Column(
            "classification_group",
            sa.Enum(
                "pathogenic",
                "uncertain",
                "benign",
                "conflicting",
                "other",
                name="classification_group",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("review_status", sa.Text(), nullable=False),
        sa.Column("stars", sa.SmallInteger(), nullable=False),
        sa.Column("submitter_count", sa.Integer(), nullable=True),
        sa.Column("last_evaluated", sa.Date(), nullable=True),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.CheckConstraint("stars BETWEEN 0 AND 4", name=op.f("ck_clinvar_record_stars")),
        sa.ForeignKeyConstraint(
            ["release_id"],
            ["data_release.id"],
            name=op.f("fk_clinvar_record_release_id_data_release"),
        ),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["variant.id"],
            name=op.f("fk_clinvar_record_variant_id_variant"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("variant_id", "kind", name=op.f("pk_clinvar_record")),
    )
    op.create_table(
        "gene_alias",
        sa.Column("gene_id", sa.Integer(), nullable=False),
        sa.Column("alias", sa.Text(), nullable=False),
        sa.Column(
            "kind",
            sa.Enum(
                "previous", "alternative", name="kind", native_enum=False, create_constraint=True
            ),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["gene_id"], ["gene.id"], name=op.f("fk_gene_alias_gene_id_gene"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("gene_id", "alias", name=op.f("pk_gene_alias")),
    )
    op.create_index(
        "ix_gene_alias_alias_trigram",
        "gene_alias",
        ["alias"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"alias": "gin_trgm_ops"},
    )
    op.create_index(
        "ix_gene_alias_alias_upper", "gene_alias", [sa.literal_column("upper(alias)")], unique=False
    )
    op.create_table(
        "protein_feature",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("protein_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("start_position", sa.Integer(), nullable=True),
        sa.Column("end_position", sa.Integer(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column(
            "evidence", postgresql.JSONB(astext_type=sa.Text()), server_default="[]", nullable=False
        ),
        sa.CheckConstraint(
            "start_position BETWEEN 1 AND end_position",
            name=op.f("ck_protein_feature_start_before_end"),
        ),
        sa.ForeignKeyConstraint(
            ["protein_id"],
            ["protein.id"],
            name=op.f("fk_protein_feature_protein_id_protein"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_protein_feature")),
    )
    op.create_index(
        op.f("ix_protein_feature_protein_id"), "protein_feature", ["protein_id"], unique=False
    )
    op.create_table(
        "structure",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("protein_id", sa.Integer(), nullable=False),
        sa.Column("model_id", sa.Text(), nullable=False),
        sa.Column("model_version", sa.Integer(), nullable=False),
        sa.Column("model_url", sa.Text(), nullable=False),
        sa.Column("confidence_url", sa.Text(), nullable=True),
        sa.Column("aligned_error_url", sa.Text(), nullable=True),
        sa.Column(
            "mean_confidence", sa.Numeric(precision=5, scale=2, asdecimal=False), nullable=False
        ),
        sa.Column("start_position", sa.Integer(), nullable=False),
        sa.Column("end_position", sa.Integer(), nullable=False),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "mean_confidence BETWEEN 0 AND 100", name=op.f("ck_structure_mean_confidence")
        ),
        sa.CheckConstraint(
            "start_position BETWEEN 1 AND end_position", name=op.f("ck_structure_start_before_end")
        ),
        sa.ForeignKeyConstraint(
            ["protein_id"],
            ["protein.id"],
            name=op.f("fk_structure_protein_id_protein"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["release_id"], ["data_release.id"], name=op.f("fk_structure_release_id_data_release")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_structure")),
        sa.UniqueConstraint("model_id", name=op.f("uq_structure_model_id")),
    )
    op.create_index(op.f("ix_structure_protein_id"), "structure", ["protein_id"], unique=False)
    op.create_table(
        "transcript",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("gene_id", sa.Integer(), nullable=False),
        sa.Column(
            "mane_status",
            sa.Enum(
                "select",
                "plus_clinical",
                name="mane_status",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("refseq_id", sa.Text(), nullable=False),
        sa.Column("ensembl_id", sa.Text(), nullable=False),
        sa.Column("refseq_protein_id", sa.Text(), nullable=True),
        sa.Column("ensembl_protein_id", sa.Text(), nullable=True),
        sa.Column(
            "chromosome",
            sa.Enum(
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "10",
                "11",
                "12",
                "13",
                "14",
                "15",
                "16",
                "17",
                "18",
                "19",
                "20",
                "21",
                "22",
                "X",
                "Y",
                "MT",
                name="chromosome",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=True,
        ),
        sa.Column("start_position", sa.Integer(), nullable=True),
        sa.Column("end_position", sa.Integer(), nullable=True),
        sa.Column("strand", sa.SmallInteger(), nullable=True),
        sa.Column("coding_start", sa.Integer(), nullable=True),
        sa.Column("coding_end", sa.Integer(), nullable=True),
        sa.Column("coding_sequence", sa.Text(), nullable=True),
        sa.Column("release_id", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "num_nonnulls(chromosome, start_position, end_position, strand) IN (0, 4)",
            name=op.f("ck_transcript_position_complete_or_absent"),
        ),
        sa.CheckConstraint(
            "num_nonnulls(coding_start, coding_end) = 0 OR num_nonnulls(coding_start, coding_end, start_position) = 3",
            name=op.f("ck_transcript_coding_complete_or_absent"),
        ),
        sa.CheckConstraint(
            "start_position <= coding_start AND coding_start <= coding_end AND coding_end <= end_position",
            name=op.f("ck_transcript_coding_inside_transcript"),
        ),
        sa.CheckConstraint(
            "start_position BETWEEN 1 AND end_position", name=op.f("ck_transcript_start_before_end")
        ),
        sa.CheckConstraint("strand IN (-1, 1)", name=op.f("ck_transcript_strand")),
        sa.ForeignKeyConstraint(
            ["gene_id"], ["gene.id"], name=op.f("fk_transcript_gene_id_gene"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["release_id"], ["data_release.id"], name=op.f("fk_transcript_release_id_data_release")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_transcript")),
        sa.UniqueConstraint("ensembl_id", name=op.f("uq_transcript_ensembl_id")),
        sa.UniqueConstraint("refseq_id", name=op.f("uq_transcript_refseq_id")),
    )
    op.create_index("ix_transcript_gene_id", "transcript", ["gene_id"], unique=False)
    op.create_index(
        "uq_transcript_one_select_per_gene",
        "transcript",
        ["gene_id"],
        unique=True,
        postgresql_where="mane_status = 'select'",
    )
    op.create_table(
        "clinvar_record_condition",
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column(
            "kind",
            sa.Enum(
                "germline",
                "somatic_impact",
                "oncogenicity",
                name="kind",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("condition_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["condition_id"],
            ["condition.id"],
            name=op.f("fk_clinvar_record_condition_condition_id_condition"),
        ),
        sa.ForeignKeyConstraint(
            ["variant_id", "kind"],
            ["clinvar_record.variant_id", "clinvar_record.kind"],
            name=op.f("fk_clinvar_record_condition_variant_id_kind_clinvar_record"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "variant_id", "kind", "condition_id", name=op.f("pk_clinvar_record_condition")
        ),
    )
    op.create_table(
        "exon",
        sa.Column("transcript_id", sa.Integer(), nullable=False),
        sa.Column("number", sa.SmallInteger(), nullable=False),
        sa.Column("start_position", sa.Integer(), nullable=False),
        sa.Column("end_position", sa.Integer(), nullable=False),
        sa.CheckConstraint("number >= 1", name=op.f("ck_exon_number_from_one")),
        sa.CheckConstraint(
            "start_position BETWEEN 1 AND end_position", name=op.f("ck_exon_start_before_end")
        ),
        sa.ForeignKeyConstraint(
            ["transcript_id"],
            ["transcript.id"],
            name=op.f("fk_exon_transcript_id_transcript"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("transcript_id", "number", name=op.f("pk_exon")),
    )
    op.create_table(
        "protein_link",
        sa.Column("transcript_id", sa.Integer(), nullable=False),
        sa.Column("protein_id", sa.Integer(), nullable=False),
        sa.Column("sequence_identical", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(
            ["protein_id"],
            ["protein.id"],
            name=op.f("fk_protein_link_protein_id_protein"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["transcript_id"],
            ["transcript.id"],
            name=op.f("fk_protein_link_transcript_id_transcript"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("transcript_id", "protein_id", name=op.f("pk_protein_link")),
    )
    op.create_index(
        op.f("ix_protein_link_protein_id"), "protein_link", ["protein_id"], unique=False
    )
    op.create_table(
        "variant_consequence",
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column("transcript_id", sa.Integer(), nullable=False),
        sa.Column(
            "consequence",
            sa.Enum(
                "missense_variant",
                "synonymous_variant",
                "stop_gained",
                "stop_lost",
                "start_lost",
                "frameshift_variant",
                "inframe_deletion",
                "inframe_insertion",
                "inframe_indel",
                "splice_donor_variant",
                "splice_acceptor_variant",
                "intron_variant",
                "5_prime_UTR_variant",
                "3_prime_UTR_variant",
                "non_coding_transcript_variant",
                "upstream_gene_variant",
                "downstream_gene_variant",
                name="consequence",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("hgvs_c", sa.Text(), nullable=True),
        sa.Column("hgvs_p", sa.Text(), nullable=True),
        sa.Column("ref_codon", sa.Text(), nullable=True),
        sa.Column("alt_codon", sa.Text(), nullable=True),
        sa.Column("ref_amino_acid", sa.Text(), nullable=True),
        sa.Column("alt_amino_acid", sa.Text(), nullable=True),
        sa.Column("protein_position", sa.Integer(), nullable=True),
        sa.Column("recalculation_agrees", sa.Boolean(), nullable=True),
        sa.CheckConstraint(
            "protein_position >= 1", name=op.f("ck_variant_consequence_protein_position_from_one")
        ),
        sa.ForeignKeyConstraint(
            ["transcript_id"],
            ["transcript.id"],
            name=op.f("fk_variant_consequence_transcript_id_transcript"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["variant.id"],
            name=op.f("fk_variant_consequence_variant_id_variant"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("variant_id", "transcript_id", name=op.f("pk_variant_consequence")),
    )
    op.create_index(
        "ix_variant_consequence_transcript_position",
        "variant_consequence",
        ["transcript_id", "protein_position", "variant_id"],
        unique=False,
    )


def downgrade() -> None:
    # The pg_trgm extension stays: something else in this database may use it.
    op.drop_index("ix_variant_consequence_transcript_position", table_name="variant_consequence")
    op.drop_table("variant_consequence")
    op.drop_index(op.f("ix_protein_link_protein_id"), table_name="protein_link")
    op.drop_table("protein_link")
    op.drop_table("exon")
    op.drop_table("clinvar_record_condition")
    op.drop_index(
        "uq_transcript_one_select_per_gene",
        table_name="transcript",
        postgresql_where="mane_status = 'select'",
    )
    op.drop_index("ix_transcript_gene_id", table_name="transcript")
    op.drop_table("transcript")
    op.drop_index(op.f("ix_structure_protein_id"), table_name="structure")
    op.drop_table("structure")
    op.drop_index(op.f("ix_protein_feature_protein_id"), table_name="protein_feature")
    op.drop_table("protein_feature")
    op.drop_index("ix_gene_alias_alias_upper", table_name="gene_alias")
    op.drop_index(
        "ix_gene_alias_alias_trigram",
        table_name="gene_alias",
        postgresql_using="gin",
        postgresql_ops={"alias": "gin_trgm_ops"},
    )
    op.drop_table("gene_alias")
    op.drop_table("clinvar_record")
    op.drop_index("ix_variant_rsid", table_name="variant", postgresql_where="rsid IS NOT NULL")
    op.drop_index(
        "ix_variant_clinvar_id", table_name="variant", postgresql_where="clinvar_id IS NOT NULL"
    )
    op.drop_table("variant")
    op.drop_index(
        "ix_protein_name_trigram",
        table_name="protein",
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops"},
    )
    op.drop_table("protein")
    op.drop_index("uq_gene_symbol_upper", table_name="gene")
    op.drop_index(
        "ix_gene_symbol_trigram",
        table_name="gene",
        postgresql_using="gin",
        postgresql_ops={"symbol": "gin_trgm_ops"},
    )
    op.drop_index(
        "ix_gene_name_trigram",
        table_name="gene",
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops"},
    )
    op.drop_index(op.f("ix_gene_ensembl_id"), table_name="gene")
    op.drop_table("gene")
    op.drop_index(
        "uq_data_release_one_current_per_source",
        table_name="data_release",
        postgresql_where="status = 'current'",
    )
    op.drop_table("data_release")
    op.drop_index(
        "uq_condition_name_medgen_id", table_name="condition", postgresql_nulls_not_distinct=True
    )
    op.drop_table("condition")
