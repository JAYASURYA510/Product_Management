using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ProductController : ControllerBase
    {
        private readonly IProductRepository productRepository;

        public ProductController(IProductRepository productRepository)
        {
            this.productRepository = productRepository;
        }

        // -------------------- Category Endpoints --------------------

        [HttpGet("GetCategories")]
        [ProducesResponseType<IReadOnlyList<CategoryDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<CategoryDto>>> GetCategories([FromQuery] bool? isActive = true, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var categories = await productRepository.GetCategoriesAsync(statusFilter, cancellationToken);
            return Ok(categories);
        }

        [HttpGet("GetCategoryById/{id:int}")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<CategoryDto>> GetCategoryById(int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var category = await productRepository.GetCategoryByIdAsync(id, isActive, cancellationToken);
            if (category is null)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(category);
        }

        [HttpPost("SaveCategory")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<CategoryDto>> CreateCategory([FromBody] CreateCategoryDto request, CancellationToken cancellationToken = default)
        {
            if (await productRepository.CategoryNameExistsAsync(request.CategoryName, null, cancellationToken))
            {
                return Conflict(new { message = "Category name already exists." });
            }

            var created = await productRepository.CreateCategoryAsync(request, cancellationToken);

            return CreatedAtAction(nameof(GetCategoryById), new { id = created.Id }, created);
        }

        [HttpPut("UpdateCategory/{id:int}")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<CategoryDto>> UpdateCategory(int id, [FromBody] UpdateCategoryDto request, CancellationToken cancellationToken = default)
        {
            if (!await productRepository.CategoryExistsAsync(id, null, cancellationToken))
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            if (await productRepository.CategoryNameExistsAsync(request.CategoryName, id, cancellationToken))
            {
                return Conflict(new { message = "Category name already exists." });
            }

            var updated = await productRepository.UpdateCategoryAsync(id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteCategory/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteCategory(int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteCategoryAsync(id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(new { message = $"Category with id {id} deactivated successfully." });
        }

        // -------------------- SubCategory Endpoints --------------------

        [HttpGet("GetSubCategories")]
        [ProducesResponseType<IReadOnlyList<SubCategoryDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<SubCategoryDto>>> GetSubCategories([FromQuery] bool? isActive = true, [FromQuery] int? categoryId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var subCategories = await productRepository.GetSubCategoriesAsync(statusFilter, categoryId, cancellationToken);
            return Ok(subCategories);
        }

        [HttpGet("GetSubCategoryById/{id:int}")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<SubCategoryDto>> GetSubCategoryById(int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var subCategory = await productRepository.GetSubCategoryByIdAsync(id, isActive, cancellationToken);
            if (subCategory is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(subCategory);
        }

        [HttpPost("SaveSubCategory")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<SubCategoryDto>> CreateSubCategory([FromBody] CreateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateSubCategoryAsync(request.CategoryId, request.SubCategoryName, request.SubCategoryCode, excludeId: null, cancellationToken);

            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateSubCategoryAsync(request, cancellationToken);

            return CreatedAtAction(nameof(GetSubCategoryById), new { id = created.Id }, created);
        }

        [HttpPut("UpdateSubCategory/{id:int}")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<SubCategoryDto>> UpdateSubCategory(int id, [FromBody] UpdateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var existing = await productRepository.GetSubCategoryByIdAsync(id, null, cancellationToken);
            if (existing is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            var validationError = await ValidateSubCategoryAsync(request.CategoryId, request.SubCategoryName, request.SubCategoryCode, excludeId: id, cancellationToken);

            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateSubCategoryAsync(id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteSubCategory/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteSubCategory(int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteSubCategoryAsync(id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(new { message = $"Sub-category with id {id} deactivated successfully." });
        }

        // -------------------- Product Endpoints --------------------

        [HttpGet("GetProducts")]
        [ProducesResponseType<IReadOnlyList<ProductDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts([FromQuery] bool? isActive = true, [FromQuery] int? categoryId = null, [FromQuery] int? subCategoryId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var products = await productRepository.GetProductsAsync(statusFilter, categoryId, subCategoryId, cancellationToken);
            return Ok(products);
        }

        [HttpGet("GetProductById/{id:int}")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductDto>> GetProductById(int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var product = await productRepository.GetProductByIdAsync(id, isActive, cancellationToken);
            if (product is null)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(product);
        }

        [HttpPost("SaveProduct")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<ProductDto>> CreateProduct([FromBody] CreateProductDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateProductAsync(request.ProductCode, request.CategoryId, request.SubCategoryId, excludeId: null, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateProductAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetProductById), new { id = created.Id }, created);
        }

        [HttpPut("UpdateProduct/{id:int}")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<ProductDto>> UpdateProduct(int id, [FromBody] UpdateProductDto request, CancellationToken cancellationToken = default)
        {
            if (!await productRepository.ProductExistsAsync(id, null, cancellationToken))
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            var validationError = await ValidateProductAsync(request.ProductCode, request.CategoryId, request.SubCategoryId, excludeId: id, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateProductAsync(id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteProduct/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteProduct(int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteProductAsync(id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(new { message = $"Product with id {id} deactivated successfully." });
        }

        // -------------------- ProductStock Endpoints --------------------

        [HttpGet("GetProductStocks")]
        [ProducesResponseType<IReadOnlyList<ProductStockDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<ProductStockDto>>> GetProductStocks([FromQuery] bool? isActive = true, [FromQuery] int? productId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var stocks = await productRepository.GetProductStocksAsync(statusFilter, productId, cancellationToken);
            return Ok(stocks);
        }

        [HttpGet("GetProductStockById/{id:int}")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductStockDto>> GetProductStockById(int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var stock = await productRepository.GetProductStockByIdAsync(id, isActive, cancellationToken);
            if (stock is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(stock);
        }

        [HttpPost("SaveProductStock")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<ProductStockDto>> CreateProductStock([FromBody] CreateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateProductStockAsync(request.ProductId, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateProductStockAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetProductStockById), new { id = created.Id }, created);
        }

        [HttpPut("UpdateProductStock/{id:int}")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductStockDto>> UpdateProductStock(int id, [FromBody] UpdateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var existing = await productRepository.GetProductStockByIdAsync(id, null, cancellationToken);
            if (existing is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            var validationError = await ValidateProductStockAsync(request.ProductId, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateProductStockAsync(id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteProductStock/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteProductStock(int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteProductStockAsync(id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(new { message = $"Product stock with id {id} deactivated successfully." });
        }

        private async Task<ActionResult?> ValidateSubCategoryAsync(int categoryId, string subCategoryName, string? subCategoryCode, int? excludeId, CancellationToken cancellationToken)
        {
            if (!await productRepository.CategoryExistsAsync(categoryId, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active category with id {categoryId} does not exist." });
            }

            if (await productRepository.SubCategoryNameExistsAsync(categoryId, subCategoryName, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Sub-category name already exists in this category." });
            }

            if (!string.IsNullOrWhiteSpace(subCategoryCode)
                && await productRepository.SubCategoryCodeExistsAsync(subCategoryCode, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Sub-category code already exists." });
            }

            return null;
        }

        private async Task<ActionResult?> ValidateProductAsync(string? productCode, int? categoryId, int? subCategoryId, int? excludeId, CancellationToken cancellationToken)
        {
            if (!string.IsNullOrWhiteSpace(productCode)
                && await productRepository.ProductCodeExistsAsync(productCode, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Product code already exists." });
            }

            if (categoryId.HasValue
                && !await productRepository.CategoryExistsAsync(categoryId.Value, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active category with id {categoryId.Value} does not exist." });
            }

            if (subCategoryId.HasValue)
            {
                var subCategory = await productRepository.GetSubCategoryByIdAsync(subCategoryId.Value, isActive: true, cancellationToken);
                if (subCategory is null)
                {
                    return BadRequest(new { message = $"Active sub-category with id {subCategoryId.Value} does not exist." });
                }

                if (categoryId.HasValue && subCategory.CategoryId != categoryId.Value)
                {
                    return BadRequest(new { message = $"Sub-category with id {subCategoryId.Value} does not belong to category id {categoryId.Value}." });
                }
            }

            return null;
        }

        private async Task<ActionResult?> ValidateProductStockAsync(int productId, CancellationToken cancellationToken)
        {
            if (!await productRepository.ProductExistsAsync(productId, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active product with id {productId} does not exist." });
            }

            return null;
        }
    }
}

