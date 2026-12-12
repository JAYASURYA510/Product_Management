using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Data.DTOs
{
    public class CompanyDetailsDto
    {
        public int Id { get; set; }
        public Guid TenantId { get; set; }
        public string CompanyName { get; set; } = string.Empty;
        public string? PhoneNo { get; set; }
        public string? Email { get; set; }
        public string? AddressLine1 { get; set; }
        public string? AddressLine2 { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime? CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateCompanyDetailsDto
    {
        [Required(ErrorMessage = "Company name is required.")]
        [MaxLength(150)]
        public string CompanyName { get; set; } = string.Empty;

        [MaxLength(20)]
        public string? PhoneNo { get; set; }

        [EmailAddress(ErrorMessage = "E-mail address is invalid.")]
        [MaxLength(256)]
        public string? Email { get; set; }

        [MaxLength(255)]
        public string? AddressLine1 { get; set; }

        [MaxLength(255)]
        public string? AddressLine2 { get; set; }

        [MaxLength(100)]
        public string? City { get; set; }

        [MaxLength(100)]
        public string? State { get; set; }

        public int? CreatedBy { get; set; }
    }

    public class UpdateCompanyDetailsDto
    {
        [Required(ErrorMessage = "Company name is required.")]
        [MaxLength(150)]
        public string CompanyName { get; set; } = string.Empty;

        [MaxLength(20)]
        public string? PhoneNo { get; set; }

        [EmailAddress(ErrorMessage = "E-mail address is invalid.")]
        [MaxLength(256)]
        public string? Email { get; set; }

        [MaxLength(255)]
        public string? AddressLine1 { get; set; }

        [MaxLength(255)]
        public string? AddressLine2 { get; set; }

        [MaxLength(100)]
        public string? City { get; set; }

        [MaxLength(100)]
        public string? State { get; set; }

        public int? UpdatedBy { get; set; }
    }
}
